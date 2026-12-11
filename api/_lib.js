// Shared helpers for the Vercel serverless functions in /api.
// Files starting with "_" are not exposed as routes by Vercel.
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

/* ---------------- environment ---------------- */
const env = (k) => process.env[k] || "";
export const config = {
  supabaseUrl: () => env("SUPABASE_URL") || env("VITE_SUPABASE_URL"),
  serviceKey: () => env("SUPABASE_SERVICE_ROLE_KEY"),
  keyId: () => env("RAZORPAY_KEY_ID"),
  keySecret: () => env("RAZORPAY_KEY_SECRET"),
  webhookSecret: () => env("RAZORPAY_WEBHOOK_SECRET"),
};
export function missingEnv(names) {
  const map = {
    SUPABASE_URL: config.supabaseUrl(), SUPABASE_SERVICE_ROLE_KEY: config.serviceKey(),
    RAZORPAY_KEY_ID: config.keyId(), RAZORPAY_KEY_SECRET: config.keySecret(), RAZORPAY_WEBHOOK_SECRET: config.webhookSecret(),
  };
  return names.filter((n) => !map[n]);
}

/* ---------------- Supabase (service role: server only, bypasses RLS) ---------------- */
let client = null;
export function db() {
  if (globalThis.__SV_TEST_DB__) return globalThis.__SV_TEST_DB__; // used by the local test suite only
  if (!client) client = createClient(config.supabaseUrl(), config.serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/* ---------------- HTTP helpers ---------------- */
export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
export async function readJson(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  const raw = typeof req.body === "string" ? req.body : Buffer.isBuffer(req.body) ? req.body.toString("utf8") : await readRaw(req);
  try { return raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error("Invalid JSON body"), { status: 400 }); }
}
export async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === "string" ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString("utf8");
}

/* ---------------- pricing (must match the storefront) ---------------- */
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export function calc(price, qty, taxRate, discRate = 0) {
  const subtotal = r2(price * qty);
  const discount = r2((subtotal * (Number(discRate) || 0)) / 100);
  const tax = r2(((subtotal - discount) * (Number(taxRate) || 0)) / 100);
  return { subtotal, discount, tax, total: r2(subtotal - discount + tax) };
}
export const toCharge = (a, rate) => {
  const subtotal = r2(a.subtotal * rate), discount = r2(a.discount * rate), tax = r2(a.tax * rate);
  return { subtotal, discount, tax, total: r2(subtotal - discount + tax) };
};
// Currencies Razorpay can present to international customers (all have 2 decimals).
export const CHARGEABLE = ["USD", "EUR", "GBP", "AED", "CNY"];
export function chargeCurrencyFor(country, displayCur, list) {
  if (country === "IN") return "INR";
  const allowed = (Array.isArray(list) ? list : ["USD"]).filter((c) => CHARGEABLE.includes(c));
  return allowed.includes(displayCur) ? displayCur : "USD";
}
export const COUNTRIES = ["US", "IN", "AE", "CN", "ES", "FR", "DE", "JP", "RU", "BR", "ID", "GB"];
export const DIAL = { US: "+1", IN: "+91", AE: "+971", CN: "+86", ES: "+34", FR: "+33", DE: "+49", JP: "+81", RU: "+7", BR: "+55", ID: "+62", GB: "+44" };
export const DEFAULT_SETTINGS = {
  rates: { USD: 1, EUR: 0.92, GBP: 0.79, INR: 84.5, AED: 3.6725, CNY: 7.25, JPY: 152, RUB: 95, BRL: 5.6, IDR: 16000 },
  taxes: { US: 0, IN: 18, AE: 5, CN: 13, ES: 21, FR: 20, DE: 19, JP: 10, RU: 20, BR: 0, ID: 11, GB: 20 },
  corp: { discount: 15, minQty: 5 },
  pay: { chargeCurrencies: ["USD", "EUR", "GBP", "AED"] },
};
export const newOrderId = (prefix = "SV") => {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `${prefix}-${String(d.getUTCFullYear()).slice(2)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${crypto.randomBytes(3).toString("hex").toUpperCase().slice(0, 5)}`;
};
const clip = (v, n = 200) => String(v ?? "").trim().slice(0, n);
export function cleanCustomer(c = {}) {
  const country = COUNTRIES.includes(c.country) ? c.country : null;
  const out = {
    name: clip(c.name, 120), email: clip(c.email, 160).toLowerCase(), country,
    mobile: String(c.mobile || "").replace(/\D/g, "").replace(/^0+/, "").slice(0, 15), dial: country ? DIAL[country] : "",
    street: clip(c.street), city: clip(c.city, 100), region: clip(c.region, 100), postal: clip(c.postal, 12).toUpperCase(),
  };
  const errors = [];
  if (out.name.length < 3) errors.push("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) errors.push("email");
  if (!country) errors.push("country");
  if (out.mobile.length < 7) errors.push("mobile");
  if (out.street.length < 5) errors.push("street");
  if (out.city.length < 2) errors.push("city");
  return { customer: out, errors };
}

/* ---------------- Razorpay ---------------- */
export async function razorpay(method, path, body) {
  const auth = Buffer.from(`${config.keyId()}:${config.keySecret()}`).toString("base64");
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method, headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.error?.description || `Razorpay error ${r.status}`), { status: 502 });
  return j;
}
export function hmacHex(secret, payload) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}
export function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""), "utf8"), y = Buffer.from(String(b || ""), "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export function describePayment(p = {}) {
  const m = p.method;
  if (m === "upi") return ["UPI", p.vpa || "UPI"];
  if (m === "card") return ["Credit/Debit Card", p.card ? `${p.card.network || "Card"} •••• ${p.card.last4 || ""}`.trim() : "Card"];
  if (m === "netbanking") return ["Net Banking", p.bank || "Net Banking"];
  if (m === "wallet") return [p.wallet === "paypal" ? "PayPal" : "Wallet", p.wallet || "Wallet"];
  return [m ? m.toUpperCase() : "Online", m || ""];
}

/* Mark an order paid (used by verify-payment and the webhook). Idempotent. */
export async function markPaid(razorpayOrderId, payment) {
  const { data: row, error } = await db().from("orders").select("id,status,data").eq("razorpay_order_id", razorpayOrderId).maybeSingle();
  if (error) throw error;
  if (!row) throw Object.assign(new Error("Order not found"), { status: 404 });
  if (row.status !== "Pending") return { ...row.data, id: row.id, status: row.status };
  const expected = Math.round(Number(row.data.total) * 100);
  if (payment.amount !== undefined && Number(payment.amount) !== expected) throw Object.assign(new Error("Amount mismatch"), { status: 400 });
  const [method, methodDetail] = describePayment(payment);
  const order = { ...row.data, status: "Paid", paymentId: payment.id, method, methodDetail, paidAt: new Date().toISOString() };
  const { error: upErr } = await db().from("orders").update({ status: "Paid", payment_id: payment.id, data: order }).eq("id", row.id).eq("status", "Pending");
  if (upErr) throw upErr;
  return order;
}
