/* =====================================================================
 * ShieldVault Store — Genuine Antivirus Licenses (single-file React app)
 * International edition: prices in USD, live currency converter, 12 storefront
 * languages with flags, and a checkout address form that follows each
 * country's standard (states / provinces / prefectures, postal-code format,
 * phone dialling code, local tax rate).
 * Stack: React + Tailwind CSS + lucide-react. Data persists in localStorage.
 *
 * ---------------------------------------------------------------------
 * PRODUCTION PLUG-IN POINTS (search for "PRODUCTION:" in this file)
 * ---------------------------------------------------------------------
 * 1) SUPABASE (database for products, orders, exchange & tax rates)
 *    npm i @supabase/supabase-js
 *    import { createClient } from "@supabase/supabase-js";
 *    const supabase = createClient(
 *      "https://YOUR-PROJECT.supabase.co",   // <-- SUPABASE_URL
 *      "YOUR-ANON-PUBLIC-KEY"                // <-- SUPABASE_ANON_KEY (never the service_role key in the browser)
 *    );
 *    Suggested tables:
 *      products(id uuid pk, name text, brand text, image text, mrp_usd numeric, price_usd numeric,
 *               validity text, devices int, category text, description text,
 *               features text[], in_stock bool, created_at timestamptz default now())
 *      orders(id text pk, created_at timestamptz, customer jsonb, country text, product_id uuid,
 *             product_name text, qty int, subtotal numeric, tax_rate numeric, tax numeric,
 *             total numeric, currency text default 'USD', display_currency text,
 *             display_rate numeric, method text, status text, payment_id text)
 *      fx_rates(code text pk, per_usd numeric, updated_at timestamptz)
 *      tax_rates(country text pk, rate numeric)
 *    Protect writes with Row Level Security; only authenticated admins may
 *    change products, rates, or read all orders.
 *    Live FX: refresh fx_rates from your server on a schedule using any FX API.
 *
 * 2) RAZORPAY CHECKOUT SDK (live payments, international)
 *    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
 *    a) Your server creates an order: POST https://api.razorpay.com/v1/orders
 *       with { amount: Math.round(total*100), currency: "USD", receipt: orderId }
 *       using KEY_ID + KEY_SECRET (secret stays on the server!). International
 *       payments must be enabled on your Razorpay account; UPI/Net Banking need INR.
 *    b) The browser opens: new window.Razorpay({ key: "rzp_live_XXXX",
 *       amount, currency, order_id, name: "ShieldVault Store",
 *       prefill: { name, email, contact }, handler: (resp) => verifyOnServer(resp) }).open();
 *    c) The server verifies razorpay_signature (HMAC-SHA256) before marking the
 *       order PAID and emailing / WhatsApp-ing the license key.
 *
 * In this demo the payment screen is a SIMULATION: no money moves and no card
 * data is stored (only the last 4 digits are kept for the receipt).
 * Exchange rates, tax rates and prices are SAMPLE values — set them in Admin.
 * ===================================================================== */

import React, { useState, useEffect, useMemo, useRef, createContext, useContext } from "react";
import {
  Shield, ShieldCheck, Search, ShoppingBag, Lock, X, Minus, Plus, Check,
  CheckCircle2, CreditCard, Smartphone, Building2, Loader2, Printer, Download,
  Mail, MessageCircle, Zap, Star, Package, Pencil, Trash2, Upload, LayoutDashboard,
  ClipboardList, PlusCircle, LogOut, ArrowLeft, ArrowRight, BadgeCheck, Monitor,
  Clock, Sparkles, KeyRound, Copy, MapPin, User, Phone, AlertCircle, QrCode,
  Headphones, RefreshCw, Globe, ChevronDown, Coins, Percent, Users, Wallet,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";

/* ----------------------------- CONFIG ------------------------------ */
const ADMIN_PIN = "1234"; // DEMO mode only. In LIVE mode admins sign in with Supabase email + password.
const LS_PRODUCTS = "shieldvault_products_v2"; // v2 = prices in USD
const LS_ORDERS = "shieldvault_orders_v1";
const LS_RATES = "shieldvault_fx_v1";
const LS_TAX = "shieldvault_tax_v1";
const LS_CUR = "shieldvault_currency_v1";
const LS_QUOTES = "shieldvault_quotes_v1";
const LS_CORP = "shieldvault_corp_v1";
const LS_PAY = "shieldvault_pay_v1";
const DEFAULT_CORP = { discount: 15, minQty: 5 }; // corporate bulk offer: % off when a company buys at least minQty licenses

const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman & Nicobar","Chandigarh","Dadra & Nagar Haveli and Daman & Diu","Delhi","Jammu & Kashmir","Ladakh","Lakshadweep","Puducherry"];
const BANKS = ["State Bank of India","HDFC Bank","ICICI Bank","Axis Bank","Kotak Mahindra Bank","Bank of Baroda","Punjab National Bank","Union Bank of India","Bank of Maharashtra","IDFC FIRST Bank"];
const GRADS = [
  "from-indigo-500 via-violet-500 to-fuchsia-500",
  "from-sky-500 via-indigo-500 to-violet-600",
  "from-emerald-500 via-teal-500 to-sky-500",
  "from-amber-400 via-orange-500 to-rose-500",
  "from-rose-500 via-pink-500 to-violet-500",
  "from-slate-700 via-indigo-700 to-violet-700",
];

/* Sample catalogue — prices in USD (demo values; set real prices in Admin) */
const SEED = [
  { id: "p1", name: "Quick Heal Total Security", brand: "Quick Heal", mrp: 149.99, price: 89.99, validity: "1 Year", devices: 1, category: "Total Security", grad: 3,
    description: "Trusted all-round protection with ransomware shield, safe banking and parental control.",
    features: ["Anti-Ransomware", "Safe Banking", "Parental Control", "Webcam Protection", "PC Tuner"], inStock: true, rating: 4.6 },
  { id: "p2", name: "Kaspersky Premium", brand: "Kaspersky", mrp: 199.99, price: 119.99, validity: "1 Year", devices: 3, category: "Total Security", grad: 2,
    description: "Premium protection with unlimited VPN, password manager and identity protection for PC, Mac & mobile.",
    features: ["Unlimited VPN", "Password Manager", "Identity Protection", "Performance Boost", "Remote IT Support"], inStock: true, rating: 4.8 },
  { id: "p3", name: "Bitdefender Total Security", brand: "Bitdefender", mrp: 219.99, price: 129.99, validity: "1 Year", devices: 5, category: "Total Security", grad: 4,
    description: "Award-winning multi-layer protection for Windows, macOS, Android and iOS with minimal system impact.",
    features: ["Multi-Layer Ransomware", "Anti-Tracker", "Microphone Monitor", "200 MB/day VPN", "Autopilot"], inStock: true, rating: 4.8 },
  { id: "p4", name: "Norton 360 Deluxe", brand: "Norton", mrp: 189.99, price: 109.99, validity: "1 Year", devices: 3, category: "Internet Security", grad: 1,
    description: "Device security plus Secure VPN, 25 GB cloud backup and dark web monitoring in one subscription.",
    features: ["Secure VPN", "25 GB Cloud Backup", "Dark Web Monitoring", "SafeCam", "Password Manager"], inStock: true, rating: 4.7 },
  { id: "p5", name: "McAfee Total Protection", brand: "McAfee", mrp: 249.99, price: 139.99, validity: "1 Year", devices: 10, category: "Total Security", grad: 0,
    description: "Family-wide protection for up to 10 devices with identity monitoring, secure VPN and web protection.",
    features: ["10 Devices", "Identity Monitoring", "Secure VPN", "Web Protection", "File Shredder"], inStock: true, rating: 4.5 },
  { id: "p6", name: "ESET NOD32 Antivirus", brand: "ESET", mrp: 159.99, price: 99.99, validity: "3 Years", devices: 1, category: "Antivirus", grad: 5,
    description: "Lightweight, fast legendary antivirus — ideal for gamers and older PCs. Long 3-year validity.",
    features: ["Low System Footprint", "Gamer Mode", "Anti-Phishing", "Exploit Blocker", "UEFI Scanner"], inStock: false, rating: 4.6 },
];

/* ----------------------------- HELPERS ----------------------------- */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ZERO_DEC = { JPY: 1, IDR: 1 };
const fmtMoney = (n, code = "USD", locale = "en-US") => {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code, minimumFractionDigits: ZERO_DEC[code] ? 0 : 2, maximumFractionDigits: ZERO_DEC[code] ? 0 : 2 }).format(Number(n) || 0);
  } catch { return `${code} ${(Number(n) || 0).toFixed(2)}`; }
};
const usdEN = (n) => fmtMoney(n, "USD", "en-US");
const load = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, "0");
const newOrderId = () => {
  const d = new Date();
  return `SV-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};
const fmtDate = (iso, locale = "en-IN") => new Date(iso).toLocaleString(locale, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const deviceLabel = (n) => (Number(n) === 1 ? "1 PC" : `${n} Devices`);
const calc = (price, qty, taxRate, discRate = 0) => {
  const subtotal = r2(price * qty);
  const discount = r2((subtotal * (Number(discRate) || 0)) / 100);
  const tax = r2(((subtotal - discount) * (Number(taxRate) || 0)) / 100);
  return { subtotal, discount, tax, total: r2(subtotal - discount + tax) };
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cx = (...a) => a.filter(Boolean).join(" ");

/* Artifact-host file download (falls back to a normal browser download, then clipboard) */
async function offerFile(filename, data, mime) {
  try {
    if (window.claude && window.claude.use) {
      const dl = await window.claude.use("downloads");
      if (dl) { await dl.save({ filename, data }); return "saved"; }
    }
  } catch (e) { if (e && /declin|cancel/i.test(String(e.message || e))) return "declined"; }
  try {
    const url = URL.createObjectURL(new Blob([data], { type: mime }));
    const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {}
  try { await navigator.clipboard.writeText(data); return "copied"; } catch { return "tried"; }
}


/* ===================== LIVE MODE: Supabase + Razorpay =====================
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set (Vercel → Settings →
 * Environment Variables), the store runs LIVE:
 *   • products, settings, orders and quotes are stored in Supabase (see supabase/schema.sql)
 *   • admins sign in with email + password (Supabase Auth); only users listed in
 *     the "admins" table get in
 *   • payments go through Razorpay Checkout via the /api functions
 * Without those variables it runs as a DEMO (localStorage + simulated payment).
 * ========================================================================== */
const ENV = (() => { try { return import.meta.env || {}; } catch { return {}; } })();
const SUPA_URL = ENV.VITE_SUPABASE_URL || "";
const SUPA_ANON = ENV.VITE_SUPABASE_ANON_KEY || "";
const API_BASE = ENV.VITE_API_BASE || "";
const LIVE = Boolean(SUPA_URL && SUPA_ANON);
const supabase = LIVE ? createClient(SUPA_URL, SUPA_ANON) : null;

const DEFAULT_PAY = { chargeCurrencies: ["USD", "EUR", "GBP", "AED"] };
const CHARGEABLE = ["USD", "EUR", "GBP", "AED", "CNY"]; // currencies Razorpay presents to international buyers
/* India pays in INR (UPI, RuPay, net banking). Everyone else pays in their chosen
   currency if it is enabled in Admin → Rates & Offers, otherwise in USD. */
const chargeCurrencyFor = (country, displayCur, list) => {
  if (country === "IN") return "INR";
  const allowed = (list || ["USD"]).filter((c) => CHARGEABLE.includes(c));
  return allowed.includes(displayCur) ? displayCur : "USD";
};
const toCharge = (a, rate) => {
  const subtotal = r2(a.subtotal * rate), discount = r2(a.discount * rate), tax = r2(a.tax * rate);
  return { subtotal, discount, tax, total: r2(subtotal - discount + tax) };
};

const db = {
  async list(table, cols) {
    const { data, error } = await supabase.from(table).select(cols).order("created_at", { ascending: false }).limit(2000);
    if (error) throw error;
    return data.map((r) => ({ ...r.data, id: r.id, ...(r.status ? { status: r.status } : {}) }));
  },
  products() { return db.list("products", "id,data"); },
  orders() { return db.list("orders", "id,status,data"); },
  quotes() { return db.list("quotes", "id,status,data"); },
  async settings() {
    const { data, error } = await supabase.from("settings").select("data").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data ? data.data : null;
  },
  async saveSettings(data) {
    const { error } = await supabase.from("settings").upsert({ id: 1, data, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
  async addQuote(q) {
    const { error } = await supabase.from("quotes").insert({ id: q.id, status: "New", data: q });
    if (error) throw error;
  },
  async isAdmin(uid) {
    const { data } = await supabase.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
    return Boolean(data);
  },
};

async function api(path, body) {
  const r = await fetch(API_BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}
const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve(window.Razorpay);
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js";
  s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay did not load")));
  s.onerror = () => reject(new Error("Could not load Razorpay Checkout. Check your connection."));
  document.head.appendChild(s);
});

/* Keeps a state array in step with a Supabase table: when an admin edits the list,
   changed rows are written and removed rows deleted. mark(list) records data that
   came FROM the database so it is not written back. */
function useRemoteSync({ enabled, table, items, toRow, mode = "upsert", onError }) {
  const last = useRef(null);
  useEffect(() => {
    if (!LIVE || !enabled || last.current === null) return;
    const prevArr = last.current;
    last.current = items;
    if (prevArr === items) return;
    const prev = new Map(prevArr.map((x) => [x.id, x]));
    const ids = new Set(items.map((x) => x.id));
    const changed = items.filter((x) => prev.get(x.id) !== x);
    const removed = prevArr.filter((x) => !ids.has(x.id)).map((x) => x.id);
    (async () => {
      try {
        if (changed.length) {
          if (mode === "update") {
            for (const x of changed) { const { error } = await supabase.from(table).update(toRow(x)).eq("id", x.id); if (error) throw error; }
          } else {
            const { error } = await supabase.from(table).upsert(changed.map(toRow)); if (error) throw error;
          }
        }
        if (removed.length) { const { error } = await supabase.from(table).delete().in("id", removed); if (error) throw error; }
      } catch (e) { onError && onError(e); }
    })();
  }, [items, enabled]);
  return { mark: (list) => { last.current = list; } };
}

/* Card-network style badges for the payment screen (text only, no logos) */
function MethodBadges({ india, className }) {
  const list = india ? ["UPI", "RuPay", "VISA", "Mastercard", "NetBanking"] : ["VISA", "Mastercard", "AMEX", "PayPal", "Apple Pay", "Google Pay"];
  return (
    <div className={cx("flex flex-wrap gap-1.5", className)}>
      {list.map((b) => <span key={b} className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-slate-600 shadow-sm">{b}</span>)}
    </div>
  );
}
/* ============================ I18N ============================
 * 12 languages with country flags. Add a language: add an entry to LANGS,
 * a flag in FLAG_ART (if new) and a dictionary in DICT (missing keys fall back to English).
 * The Admin Panel stays in English for the store owner.
 * ============================================================== */
const LANGS = [
  { code: "en", native: "English", english: "English", country: "United States", flag: "us", short: "EN", locale: "en-IN" },
  { code: "hi", native: "हिन्दी", english: "Hindi", country: "India", flag: "in", short: "HI", locale: "hi-IN" },
  { code: "mr", native: "मराठी", english: "Marathi", country: "India", flag: "in", short: "MR", locale: "mr-IN-u-nu-latn" },
  { code: "ar", native: "العربية", english: "Arabic", country: "UAE", flag: "ae", short: "AR", locale: "ar-AE-u-nu-latn", rtl: true },
  { code: "zh", native: "中文", english: "Chinese", country: "China", flag: "cn", short: "ZH", locale: "zh-CN" },
  { code: "es", native: "Español", english: "Spanish", country: "Spain", flag: "es", short: "ES", locale: "es-ES" },
  { code: "fr", native: "Français", english: "French", country: "France", flag: "fr", short: "FR", locale: "fr-FR" },
  { code: "de", native: "Deutsch", english: "German", country: "Germany", flag: "de", short: "DE", locale: "de-DE" },
  { code: "ja", native: "日本語", english: "Japanese", country: "Japan", flag: "jp", short: "JA", locale: "ja-JP" },
  { code: "ru", native: "Русский", english: "Russian", country: "Russia", flag: "ru", short: "RU", locale: "ru-RU" },
  { code: "pt", native: "Português", english: "Portuguese", country: "Brazil", flag: "br", short: "PT", locale: "pt-BR" },
  { code: "id", native: "Bahasa Indonesia", english: "Indonesian", country: "Indonesia", flag: "id", short: "ID", locale: "id-ID" },
];
const SCRIPT_FONT = { ar: "Noto Sans Arabic", zh: "Noto Sans SC", ja: "Noto Sans JP", hi: "Noto Sans Devanagari", mr: "Noto Sans Devanagari" };
const LS_LANG = "shieldvault_lang_v1";
const ruPl = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; };

const DICT = {
  en: {
    all: "All", onePc: "1 PC", multi: "Multi-Device", total: "Total Security", allProducts: "All Products",
    adminPanel: "Admin Panel", ordersPlaced: "Orders placed", language: "Language",
    h1a: "Genuine Antivirus Licenses", h1b: "Instant Digital Delivery",
    heroP: "Buy Quick Heal, Kaspersky, Bitdefender, Norton, McAfee and ESET keys at the best price. Your license arrives on Email & WhatsApp within minutes of payment.",
    searchPh: "Search antivirus, brand or feature…", search: "Search",
    tr1: "100% Genuine Keys", tr2: "Delivery in 5 mins", tr3: "Secure Payments", tr4: "Install Support",
    hcTitle: "License delivered", hcAgo: "2 min ago", paid: "PAID", actKey: "Activation key", sentEmail: "Sent to email", sentWa: "Sent on WhatsApp", illus: "Illustration of a delivery notification", topRated: "Top-rated brands",
    choose: "Choose your protection", countOf: "{n} of {t} products", matching: "matching “{q}”", noMatch: "No antivirus matches your search", clear: "Clear filters",
    off: "{n}% OFF", inStock: "In Stock", outStock: "Out of Stock", buyNow: "Buy Now", unavailable: "Currently unavailable",
    pc1: "1 PC", devices: "{n} Devices", year1: "1 Year", years: "{n} Years", lifetime: "Lifetime",
    catTotal: "Total Security", catInternet: "Internet Security", catAv: "Antivirus",
    f1t: "Instant delivery", f1d: "Keys are emailed and sent on WhatsApp right after payment.", f2t: "Easy activation", f2d: "Step-by-step install guide and free remote support.",     foot: "Demo storefront — brand names belong to their owners · Payments are simulated",
    stDetails: "Details", stPayment: "Payment", stDone: "Done",
    qty: "Quantity", each: "{p} each", subtotal: "Subtotal", finalPay: "Final payable",
    custDetails: "Customer details", custSub: "Your license key will be sent to this email and WhatsApp number.",
    fName: "Full Name", fEmail: "Email Address", fMobile: "Mobile Number", fAddress: "Full Address", fCity: "City", fState: "State", fPin: "Pincode", selState: "Select state",
    phName: "e.g. Rahul Patil", phStreet: "House / Flat No., Building, Street, Area",
    eName: "Enter your full name", eEmail: "Enter a valid email, e.g. name@gmail.com", eStreet: "Enter house no. & street", eCity: "Enter city", eState: "Select state", ePin: "6-digit pincode",
    proceed: "Proceed to Payment", fixFields: "Please fix the highlighted fields to continue.",
    back: "Back", demoMode: "Demo mode", paying: "Paying ShieldVault Store", 
    upi: "UPI", card: "Card", netbanking: "Net Banking", payUpi: "Pay with UPI app", scanWith: "Scan with {app}", scanDesc: "Open any UPI app and scan to pay {a}", sampleQr: "Sample QR — not a real payment code", orUpi: "or enter UPI ID",
    debitCredit: "Debit / Credit", nameOnCard: "Name on card", cardNo: "Card number", cardHint: "Demo: use any test number like 4111 1111 1111 1111. Card details are never saved.",
    popBanks: "Popular banks", allBanks: "All banks…", payNow: "Pay {a} Now", simulated: "Simulated payment · no money is charged in this demo",
    errUpi: "Enter a valid UPI ID (e.g. name@okaxis) or leave it blank to scan the QR", errCard: "Enter a valid card number", errExp: "Enter a valid expiry (MM/YY)", errCvv: "Enter CVV", errCardName: "Enter name on card", errBank: "Select your bank",
    processing: "Processing {a}", ps1: "Contacting your bank…", ps2: "Authorising payment…", ps3: "Confirming order…", dontClose: "Please don't close this window",
    success: "Payment successful!", sentTo: "Your license key is on its way to {email} and WhatsApp {mobile}.",
    rProduct: "Product", rPlan: "Plan", rCustomer: "Customer", rContact: "Contact", rAddress: "Address", rPayment: "Payment", rDate: "Date", totalPaid: "Total paid",
    printReceipt: "Print / Download Receipt", contShop: "Continue shopping",
    tOrder: "Order placed successfully", tIdCopied: "Order ID copied", tReceipt: "Receipt copied to clipboard",
    adminAccess: "Admin access", enterPin: "Enter your 4-digit admin PIN", wrongPin: "Incorrect PIN, try again", unlock: "Unlock Admin Panel", demoPin: "Demo PIN: 1234",
    badge: "Authorised reseller keys · Worldwide delivery", f3t: "Tax invoice", f3d: "Local VAT / GST is shown at checkout, with a downloadable receipt.", plusTax: "+ tax", tax: "Tax ({r}%)", totalIncl: "Total (incl. tax)", currency: "Currency", convert: "Convert", approxNote: "Approximate amount · sample exchange rates", chargedUsd: "You are charged in USD; the local amount is approximate.", fCountry: "Country", aState: "State", aProvince: "Province", aPrefecture: "Prefecture", aRegion: "Region", aEmirate: "Emirate", aCounty: "County", pZip: "ZIP code", pPostal: "Postal code", pPostcode: "Postcode", pCep: "CEP", optional: "optional", eRequired: "This field is required", ePostal: "Invalid format, e.g. {ex}", eMobile: "Enter a valid mobile number, e.g. {ex}", upiIndia: "UPI and Net Banking are available for addresses in India.",
    corpTag: "For companies & offices", corpTitle: "Corporate bulk orders", corpOff: "{n}% OFF", corpSub: "On {q}+ licenses for companies, schools and offices", corpB1: "Company tax invoice (GST / VAT)", corpB2: "One order covers all your PCs", corpB3: "Priority setup support", corpQuote: "Get a bulk quote", corpHint: "Or tick “Company order” at checkout", coToggle: "Company / office order", coToggleSub: "{n}% off on {q}+ licenses", fCompany: "Company name", fTaxId: "Company tax ID (GSTIN / VAT)", coDiscount: "Corporate discount ({n}%)", coUnlock: "Add {k} more licenses to get {n}% off", qTitle: "Request a bulk quote", qSub: "Tell us what you need. Our corporate team replies within 24 hours.", qContact: "Contact person", qProduct: "Product", qQty: "Number of licenses", qMsg: "Message (optional)", qSend: "Send request", qThanks: "Request received!", qThanksSub: "We will email a quote to {email} within 24 hours.", qEst: "Estimated total after {n}% off", qMin: "Minimum {q} licenses", rCompany: "Company",
    secureCheckout: "Secure checkout", weAccept: "We accept", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Continue with PayPal", paypalNote: "You will approve the payment in a PayPal window.", walletNote: "Pay with a card saved in Apple Pay or Google Pay.", ps3ds: "3-D Secure check with your bank…", chargedIn: "You will be charged {a} in {c}.", securedBy: "Secured by Razorpay · PCI DSS · 3-D Secure",
  },
  hi: {
    all: "सभी", onePc: "1 पीसी", multi: "मल्टी-डिवाइस", total: "टोटल सिक्योरिटी", allProducts: "सभी प्रोडक्ट",
    adminPanel: "एडमिन पैनल", ordersPlaced: "कुल ऑर्डर", language: "भाषा",
    h1a: "असली एंटीवायरस लाइसेंस", h1b: "तुरंत डिजिटल डिलीवरी",
    heroP: "Quick Heal, Kaspersky, Bitdefender, Norton, McAfee और ESET की कीज़ सबसे अच्छी कीमत पर खरीदें। भुगतान के कुछ ही मिनटों में आपका लाइसेंस ईमेल और WhatsApp पर पहुँच जाता है।",
    searchPh: "एंटीवायरस, ब्रांड या फ़ीचर खोजें…", search: "खोजें",
    tr1: "100% असली कीज़", tr2: "5 मिनट में डिलीवरी", tr3: "सुरक्षित भुगतान", tr4: "इंस्टॉल सहायता",
    hcTitle: "लाइसेंस भेज दिया गया", hcAgo: "2 मिनट पहले", paid: "भुगतान हुआ", actKey: "एक्टिवेशन की", sentEmail: "ईमेल पर भेजा", sentWa: "WhatsApp पर भेजा", illus: "डिलीवरी सूचना का उदाहरण", topRated: "टॉप-रेटेड ब्रांड",
    choose: "अपनी सुरक्षा चुनें", countOf: "{t} में से {n} प्रोडक्ट", matching: "“{q}” से मेल खाते", noMatch: "आपकी खोज से कोई एंटीवायरस नहीं मिला", clear: "फ़िल्टर हटाएँ",
    off: "{n}% छूट", inStock: "स्टॉक में", outStock: "स्टॉक खत्म", buyNow: "अभी खरीदें", unavailable: "अभी उपलब्ध नहीं",
    pc1: "1 पीसी", devices: "{n} डिवाइस", year1: "1 साल", years: "{n} साल", lifetime: "लाइफ़टाइम",
    catTotal: "टोटल सिक्योरिटी", catInternet: "इंटरनेट सिक्योरिटी", catAv: "एंटीवायरस",
    f1t: "तुरंत डिलीवरी", f1d: "भुगतान के तुरंत बाद कीज़ ईमेल और WhatsApp पर भेजी जाती हैं।", f2t: "आसान एक्टिवेशन", f2d: "स्टेप-बाय-स्टेप इंस्टॉल गाइड और मुफ़्त रिमोट सहायता।",     foot: "डेमो स्टोर — ब्रांड नाम उनके मालिकों के हैं · भुगतान सिम्युलेटेड हैं",
    stDetails: "जानकारी", stPayment: "भुगतान", stDone: "पूरा",
    qty: "मात्रा", each: "{p} प्रति", subtotal: "उप-योग", finalPay: "कुल देय राशि",
    custDetails: "ग्राहक की जानकारी", custSub: "आपकी लाइसेंस की इसी ईमेल और WhatsApp नंबर पर भेजी जाएगी।",
    fName: "पूरा नाम", fEmail: "ईमेल पता", fMobile: "मोबाइल नंबर", fAddress: "पूरा पता", fCity: "शहर", fState: "राज्य", fPin: "पिनकोड", selState: "राज्य चुनें",
    phName: "जैसे राहुल पाटिल", phStreet: "मकान / फ़्लैट नं., बिल्डिंग, गली, क्षेत्र",
    eName: "अपना पूरा नाम लिखें", eEmail: "सही ईमेल लिखें, जैसे name@gmail.com", eStreet: "मकान नं. और गली लिखें", eCity: "शहर लिखें", eState: "राज्य चुनें", ePin: "6 अंकों का पिनकोड",
    proceed: "भुगतान के लिए आगे बढ़ें", fixFields: "आगे बढ़ने के लिए लाल रंग वाले फ़ील्ड ठीक करें।",
    back: "वापस", demoMode: "डेमो मोड", paying: "ShieldVault Store को भुगतान", 
    card: "कार्ड", netbanking: "नेट बैंकिंग", payUpi: "UPI ऐप से भुगतान करें", scanWith: "{app} से स्कैन करें", scanDesc: "कोई भी UPI ऐप खोलें और {a} भुगतान के लिए स्कैन करें", sampleQr: "सैंपल QR — असली भुगतान कोड नहीं", orUpi: "या UPI ID डालें",
    debitCredit: "डेबिट / क्रेडिट", nameOnCard: "कार्ड पर नाम", cardNo: "कार्ड नंबर", cardHint: "डेमो: 4111 1111 1111 1111 जैसा कोई भी टेस्ट नंबर डालें। कार्ड की जानकारी कभी सेव नहीं होती।",
    popBanks: "लोकप्रिय बैंक", allBanks: "सभी बैंक…", payNow: "{a} अभी भुगतान करें", simulated: "सिम्युलेटेड भुगतान · इस डेमो में कोई पैसा नहीं कटता",
    errUpi: "सही UPI ID डालें (जैसे name@okaxis) या QR स्कैन करने के लिए खाली छोड़ें", errCard: "सही कार्ड नंबर डालें", errExp: "सही एक्सपायरी डालें (MM/YY)", errCvv: "CVV डालें", errCardName: "कार्ड पर नाम डालें", errBank: "अपना बैंक चुनें",
    processing: "{a} प्रोसेस हो रहा है", ps1: "आपके बैंक से संपर्क…", ps2: "भुगतान की पुष्टि…", ps3: "ऑर्डर कन्फ़र्म हो रहा है…", dontClose: "कृपया यह विंडो बंद न करें",
    success: "भुगतान सफल!", sentTo: "आपकी लाइसेंस की {email} और WhatsApp {mobile} पर भेजी जा रही है।",
    rProduct: "प्रोडक्ट", rPlan: "प्लान", rCustomer: "ग्राहक", rContact: "संपर्क", rAddress: "पता", rPayment: "भुगतान", rDate: "तारीख", totalPaid: "कुल भुगतान",
    printReceipt: "रसीद प्रिंट / डाउनलोड करें", contShop: "खरीदारी जारी रखें",
    tOrder: "ऑर्डर सफलतापूर्वक हो गया", tIdCopied: "ऑर्डर ID कॉपी हुई", tReceipt: "रसीद क्लिपबोर्ड पर कॉपी हुई",
    adminAccess: "एडमिन एक्सेस", enterPin: "अपना 4 अंकों का एडमिन PIN डालें", wrongPin: "गलत PIN, फिर से कोशिश करें", unlock: "एडमिन पैनल खोलें", demoPin: "डेमो PIN: 1234",
    badge: "अधिकृत रीसेलर कीज़ · दुनिया भर में डिलीवरी", f3t: "टैक्स बिल", f3d: "चेकआउट पर स्थानीय VAT / GST दिखाया जाता है, डाउनलोड करने योग्य रसीद के साथ।", plusTax: "+ टैक्स", tax: "टैक्स ({r}%)", totalIncl: "कुल (टैक्स सहित)", currency: "मुद्रा", convert: "बदलें", approxNote: "अनुमानित राशि · सैंपल विनिमय दरें", chargedUsd: "भुगतान USD में होगा; स्थानीय राशि अनुमानित है।", fCountry: "देश", aState: "राज्य", aProvince: "प्रांत", aPrefecture: "प्रीफ़ेक्चर", aRegion: "क्षेत्र", aEmirate: "अमीरात", aCounty: "काउंटी", pZip: "ZIP कोड", pPostal: "पोस्टल कोड", pPostcode: "पोस्टकोड", pCep: "CEP", optional: "वैकल्पिक", eRequired: "यह फ़ील्ड ज़रूरी है", ePostal: "गलत फ़ॉर्मेट, उदाहरण: {ex}", eMobile: "सही मोबाइल नंबर डालें, जैसे {ex}", upiIndia: "UPI और नेट बैंकिंग केवल भारत के पते के लिए उपलब्ध हैं।",
    corpTag: "कंपनियों और ऑफ़िस के लिए", corpTitle: "कॉर्पोरेट बल्क ऑर्डर", corpOff: "{n}% छूट", corpSub: "कंपनियों, स्कूलों और ऑफ़िस के लिए {q}+ लाइसेंस पर", corpB1: "कंपनी के नाम टैक्स बिल (GST / VAT)", corpB2: "एक ही ऑर्डर में सारे PC", corpB3: "प्राथमिकता वाली सेटअप सहायता", corpQuote: "बल्क कोटेशन माँगें", corpHint: "या चेकआउट पर “कंपनी ऑर्डर” चुनें", coToggle: "कंपनी / ऑफ़िस ऑर्डर", coToggleSub: "{q}+ लाइसेंस पर {n}% छूट", fCompany: "कंपनी का नाम", fTaxId: "कंपनी टैक्स ID (GSTIN / VAT)", coDiscount: "कॉर्पोरेट छूट ({n}%)", coUnlock: "{n}% छूट के लिए {k} और लाइसेंस जोड़ें", qTitle: "बल्क कोटेशन माँगें", qSub: "बताइए आपको क्या चाहिए। हमारी कॉर्पोरेट टीम 24 घंटे में जवाब देगी।", qContact: "संपर्क व्यक्ति", qProduct: "प्रोडक्ट", qQty: "लाइसेंस की संख्या", qMsg: "संदेश (वैकल्पिक)", qSend: "अनुरोध भेजें", qThanks: "अनुरोध मिल गया!", qThanksSub: "हम 24 घंटे में {email} पर कोटेशन भेजेंगे।", qEst: "{n}% छूट के बाद अनुमानित कुल", qMin: "कम से कम {q} लाइसेंस", rCompany: "कंपनी",
    secureCheckout: "सुरक्षित चेकआउट", weAccept: "हम स्वीकार करते हैं", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "PayPal से आगे बढ़ें", paypalNote: "आप PayPal विंडो में भुगतान की मंज़ूरी देंगे।", walletNote: "Apple Pay या Google Pay में सेव कार्ड से भुगतान करें।", ps3ds: "आपके बैंक से 3-D Secure जाँच…", chargedIn: "आपसे {c} में {a} लिया जाएगा।", securedBy: "Razorpay द्वारा सुरक्षित · PCI DSS · 3-D Secure",
  },
  mr: {
    all: "सर्व", onePc: "1 पीसी", multi: "मल्टी-डिव्हाइस", total: "टोटल सिक्युरिटी", allProducts: "सर्व उत्पादने",
    adminPanel: "ॲडमिन पॅनेल", ordersPlaced: "एकूण ऑर्डर", language: "भाषा",
    h1a: "अस्सल अँटीव्हायरस लायसन्स", h1b: "त्वरित डिजिटल डिलिव्हरी",
    heroP: "Quick Heal, Kaspersky, Bitdefender, Norton, McAfee आणि ESET च्या कीज सर्वोत्तम किमतीत खरेदी करा. पेमेंटनंतर काही मिनिटांत तुमचे लायसन्स ईमेल आणि WhatsApp वर मिळते.",
    searchPh: "अँटीव्हायरस, ब्रँड किंवा फीचर शोधा…", search: "शोधा",
    tr1: "100% अस्सल कीज", tr2: "5 मिनिटांत डिलिव्हरी", tr3: "सुरक्षित पेमेंट", tr4: "इन्स्टॉल सहाय्य",
    hcTitle: "लायसन्स पाठवले", hcAgo: "2 मिनिटांपूर्वी", paid: "पेमेंट झाले", actKey: "ॲक्टिव्हेशन की", sentEmail: "ईमेलवर पाठवले", sentWa: "WhatsApp वर पाठवले", illus: "डिलिव्हरी सूचनेचे उदाहरण", topRated: "टॉप-रेटेड ब्रँड",
    choose: "तुमचे संरक्षण निवडा", countOf: "{t} पैकी {n} उत्पादने", matching: "“{q}” शी जुळणारी", noMatch: "तुमच्या शोधाशी जुळणारा अँटीव्हायरस नाही", clear: "फिल्टर काढा",
    off: "{n}% सूट", inStock: "स्टॉकमध्ये", outStock: "स्टॉक संपला", buyNow: "आता खरेदी करा", unavailable: "सध्या उपलब्ध नाही",
    pc1: "1 पीसी", devices: "{n} डिव्हाइस", year1: "1 वर्ष", years: "{n} वर्षे", lifetime: "आजीवन",
    catTotal: "टोटल सिक्युरिटी", catInternet: "इंटरनेट सिक्युरिटी", catAv: "अँटीव्हायरस",
    f1t: "त्वरित डिलिव्हरी", f1d: "पेमेंटनंतर लगेच कीज ईमेल आणि WhatsApp वर पाठवल्या जातात.", f2t: "सोपे ॲक्टिव्हेशन", f2d: "टप्प्याटप्प्याने इन्स्टॉल मार्गदर्शक आणि मोफत रिमोट सहाय्य.",     foot: "डेमो स्टोअर — ब्रँड नावे त्यांच्या मालकांची आहेत · पेमेंट सिम्युलेटेड आहेत",
    stDetails: "माहिती", stPayment: "पेमेंट", stDone: "पूर्ण",
    qty: "किती हवेत", each: "प्रत्येकी {p}", subtotal: "उप-एकूण", finalPay: "एकूण देय रक्कम",
    custDetails: "ग्राहकाची माहिती", custSub: "तुमची लायसन्स की याच ईमेल आणि WhatsApp नंबरवर पाठवली जाईल.",
    fName: "नाव", fEmail: "ईमेल", fMobile: "मोबाईल नंबर", fAddress: "संपूर्ण पत्ता", fCity: "शहर", fState: "राज्य", fPin: "पिनकोड", selState: "राज्य निवडा",
    phName: "उदा. राहुल पाटील", phStreet: "घर / फ्लॅट क्र., इमारत, रस्ता, परिसर",
    eName: "तुमचे पूर्ण नाव लिहा", eEmail: "योग्य ईमेल लिहा, उदा. name@gmail.com", eStreet: "घर क्र. आणि रस्ता लिहा", eCity: "शहर लिहा", eState: "राज्य निवडा", ePin: "6 अंकी पिनकोड",
    proceed: "पेमेंटसाठी पुढे चला", fixFields: "पुढे जाण्यासाठी लाल रंगातील फील्ड दुरुस्त करा.",
    back: "मागे", demoMode: "डेमो मोड", paying: "ShieldVault Store ला पेमेंट", 
    card: "कार्ड", netbanking: "नेट बँकिंग", payUpi: "UPI ॲपने पेमेंट करा", scanWith: "{app} ने स्कॅन करा", scanDesc: "कोणतेही UPI ॲप उघडा आणि {a} भरण्यासाठी स्कॅन करा", sampleQr: "नमुना QR — खरा पेमेंट कोड नाही", orUpi: "किंवा UPI ID टाका",
    debitCredit: "डेबिट / क्रेडिट", nameOnCard: "कार्डवरील नाव", cardNo: "कार्ड नंबर", cardHint: "डेमो: 4111 1111 1111 1111 सारखा कोणताही टेस्ट नंबर वापरा. कार्डची माहिती कधीही सेव्ह होत नाही.",
    popBanks: "लोकप्रिय बँका", allBanks: "सर्व बँका…", payNow: "{a} आता भरा", simulated: "सिम्युलेटेड पेमेंट · या डेमोमध्ये पैसे कापले जात नाहीत",
    errUpi: "योग्य UPI ID टाका (उदा. name@okaxis) किंवा QR स्कॅनसाठी रिकामे ठेवा", errCard: "योग्य कार्ड नंबर टाका", errExp: "योग्य एक्सपायरी टाका (MM/YY)", errCvv: "CVV टाका", errCardName: "कार्डवरील नाव टाका", errBank: "तुमची बँक निवडा",
    processing: "{a} प्रक्रिया सुरू आहे", ps1: "तुमच्या बँकेशी संपर्क…", ps2: "पेमेंट मंजूर होत आहे…", ps3: "ऑर्डर निश्चित होत आहे…", dontClose: "कृपया ही विंडो बंद करू नका",
    success: "पेमेंट यशस्वी!", sentTo: "तुमची लायसन्स की {email} आणि WhatsApp {mobile} वर पाठवली जात आहे.",
    rProduct: "उत्पादन", rPlan: "प्लॅन", rCustomer: "ग्राहक", rContact: "संपर्क", rAddress: "पत्ता", rPayment: "पेमेंट", rDate: "दिनांक", totalPaid: "एकूण भरलेले",
    printReceipt: "पावती प्रिंट / डाउनलोड करा", contShop: "खरेदी सुरू ठेवा",
    tOrder: "ऑर्डर यशस्वीपणे झाली", tIdCopied: "ऑर्डर ID कॉपी झाला", tReceipt: "पावती क्लिपबोर्डवर कॉपी झाली",
    adminAccess: "ॲडमिन प्रवेश", enterPin: "तुमचा 4 अंकी ॲडमिन PIN टाका", wrongPin: "चुकीचा PIN, पुन्हा प्रयत्न करा", unlock: "ॲडमिन पॅनेल उघडा", demoPin: "डेमो PIN: 1234",
    badge: "अधिकृत रीसेलर कीज · जगभर डिलिव्हरी", f3t: "टॅक्स बिल", f3d: "चेकआउटवेळी स्थानिक VAT / GST दाखवला जातो, डाउनलोड करता येणाऱ्या पावतीसह.", plusTax: "+ टॅक्स", tax: "टॅक्स ({r}%)", totalIncl: "एकूण (टॅक्ससह)", currency: "चलन", convert: "बदला", approxNote: "अंदाजे रक्कम · नमुना विनिमय दर", chargedUsd: "पेमेंट USD मध्ये होईल; स्थानिक रक्कम अंदाजे आहे.", fCountry: "देश", aState: "राज्य", aProvince: "प्रांत", aPrefecture: "प्रीफेक्चर", aRegion: "प्रदेश", aEmirate: "अमिरात", aCounty: "काउंटी", pZip: "ZIP कोड", pPostal: "पोस्टल कोड", pPostcode: "पोस्टकोड", pCep: "CEP", optional: "ऐच्छिक", eRequired: "हे फील्ड आवश्यक आहे", ePostal: "चुकीचा फॉरमॅट, उदा. {ex}", eMobile: "योग्य मोबाईल नंबर टाका, उदा. {ex}", upiIndia: "UPI आणि नेट बँकिंग फक्त भारतातील पत्त्यांसाठी उपलब्ध आहे.",
    corpTag: "कंपन्या आणि ऑफिससाठी", corpTitle: "कॉर्पोरेट बल्क ऑर्डर", corpOff: "{n}% सूट", corpSub: "कंपन्या, शाळा आणि ऑफिससाठी {q}+ लायसन्सवर", corpB1: "कंपनीच्या नावे टॅक्स बिल (GST / VAT)", corpB2: "एकाच ऑर्डरमध्ये सर्व PC", corpB3: "प्राधान्याने सेटअप सहाय्य", corpQuote: "बल्क कोटेशन मागवा", corpHint: "किंवा चेकआउटला “कंपनी ऑर्डर” निवडा", coToggle: "कंपनी / ऑफिस ऑर्डर", coToggleSub: "{q}+ लायसन्सवर {n}% सूट", fCompany: "कंपनीचे नाव", fTaxId: "कंपनी टॅक्स ID (GSTIN / VAT)", coDiscount: "कॉर्पोरेट सूट ({n}%)", coUnlock: "{n}% सूटसाठी आणखी {k} लायसन्स जोडा", qTitle: "बल्क कोटेशन मागवा", qSub: "तुम्हाला काय हवे ते सांगा. आमची कॉर्पोरेट टीम 24 तासांत उत्तर देईल.", qContact: "संपर्क व्यक्ती", qProduct: "उत्पादन", qQty: "लायसन्सची संख्या", qMsg: "संदेश (ऐच्छिक)", qSend: "विनंती पाठवा", qThanks: "विनंती मिळाली!", qThanksSub: "आम्ही 24 तासांत {email} वर कोटेशन पाठवू.", qEst: "{n}% सूटनंतर अंदाजे एकूण", qMin: "किमान {q} लायसन्स", rCompany: "कंपनी",
    secureCheckout: "सुरक्षित चेकआउट", weAccept: "आम्ही स्वीकारतो", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "PayPal ने पुढे जा", paypalNote: "तुम्ही PayPal विंडोमध्ये पेमेंट मंजूर कराल.", walletNote: "Apple Pay किंवा Google Pay मध्ये सेव्ह कार्डने पेमेंट करा.", ps3ds: "तुमच्या बँकेकडून 3-D Secure तपासणी…", chargedIn: "तुमच्याकडून {c} मध्ये {a} घेतले जातील.", securedBy: "Razorpay द्वारे सुरक्षित · PCI DSS · 3-D Secure",
  },
  ar: {
    all: "الكل", onePc: "جهاز واحد", multi: "أجهزة متعددة", total: "الحماية الشاملة", allProducts: "كل المنتجات",
    adminPanel: "لوحة الإدارة", ordersPlaced: "الطلبات", language: "اللغة",
    h1a: "تراخيص برامج مكافحة فيروسات أصلية", h1b: "تسليم رقمي فوري",
    heroP: "اشترِ مفاتيح Quick Heal وKaspersky وBitdefender وNorton وMcAfee وESET بأفضل سعر. يصلك الترخيص عبر البريد الإلكتروني وواتساب خلال دقائق من الدفع.",
    searchPh: "ابحث عن برنامج أو علامة تجارية أو ميزة…", search: "بحث",
    tr1: "مفاتيح أصلية 100%", tr2: "تسليم خلال 5 دقائق", tr3: "دفع آمن", tr4: "دعم التثبيت",
    hcTitle: "تم تسليم الترخيص", hcAgo: "منذ دقيقتين", paid: "مدفوع", actKey: "مفتاح التفعيل", sentEmail: "أُرسل إلى البريد", sentWa: "أُرسل عبر واتساب", illus: "مثال توضيحي لإشعار التسليم", topRated: "علامات الأعلى تقييمًا",
    choose: "اختر حمايتك", countOf: "{n} من {t} منتجات", matching: "تطابق “{q}”", noMatch: "لا يوجد برنامج يطابق بحثك", clear: "مسح عوامل التصفية",
    off: "خصم {n}%", inStock: "متوفر", outStock: "غير متوفر", buyNow: "اشترِ الآن", unavailable: "غير متاح حاليًا",
    pc1: "جهاز واحد", devices: (n) => (n === 2 ? "جهازان" : n <= 10 ? `${n} أجهزة` : `${n} جهازًا`), year1: "سنة واحدة", years: (n) => (n === 2 ? "سنتان" : n <= 10 ? `${n} سنوات` : `${n} سنة`), lifetime: "مدى الحياة",
    catTotal: "الحماية الشاملة", catInternet: "أمن الإنترنت", catAv: "مكافحة الفيروسات",
    f1t: "تسليم فوري", f1d: "تُرسل المفاتيح بالبريد الإلكتروني وواتساب فور الدفع.", f2t: "تفعيل سهل", f2d: "دليل تثبيت خطوة بخطوة ودعم عن بُعد مجاني.",     foot: "متجر تجريبي — أسماء العلامات التجارية مملوكة لأصحابها · المدفوعات محاكاة",
    stDetails: "البيانات", stPayment: "الدفع", stDone: "تم",
    qty: "الكمية", each: "{p} للوحدة", subtotal: "المجموع الفرعي", finalPay: "المبلغ النهائي",
    custDetails: "بيانات العميل", custSub: "سيُرسل مفتاح الترخيص إلى هذا البريد ورقم واتساب.",
    fName: "الاسم الكامل", fEmail: "البريد الإلكتروني", fMobile: "رقم الجوال", fAddress: "العنوان الكامل", fCity: "المدينة", fState: "الولاية", fPin: "الرمز البريدي", selState: "اختر الولاية",
    phName: "مثال: أحمد علي", phStreet: "رقم المنزل / الشقة، المبنى، الشارع، الحي",
    eName: "أدخل اسمك الكامل", eEmail: "أدخل بريدًا صحيحًا، مثل name@gmail.com", eStreet: "أدخل رقم المنزل والشارع", eCity: "أدخل المدينة", eState: "اختر الولاية", ePin: "رمز بريدي من 6 أرقام",
    proceed: "المتابعة إلى الدفع", fixFields: "يرجى تصحيح الحقول المظللة للمتابعة.",
    back: "رجوع", demoMode: "وضع تجريبي", paying: "الدفع إلى ShieldVault Store", totalIncl: "الإجمالي (شامل الضريبة)",
    card: "بطاقة", netbanking: "الخدمات المصرفية عبر الإنترنت", payUpi: "ادفع بتطبيق UPI", scanWith: "امسح باستخدام {app}", scanDesc: "افتح أي تطبيق UPI وامسح الرمز لدفع {a}", sampleQr: "رمز QR تجريبي — ليس رمز دفع حقيقيًا", orUpi: "أو أدخل معرّف UPI",
    debitCredit: "خصم / ائتمان", nameOnCard: "الاسم على البطاقة", cardNo: "رقم البطاقة", cardHint: "تجريبي: استخدم رقمًا تجريبيًا مثل 4111 1111 1111 1111. لا تُحفظ بيانات البطاقة أبدًا.",
    popBanks: "بنوك شائعة", allBanks: "كل البنوك…", payNow: "ادفع {a} الآن", simulated: "دفع محاكى · لا يتم خصم أي مبلغ في هذا العرض",
    errUpi: "أدخل معرّف UPI صحيحًا (مثل name@okaxis) أو اتركه فارغًا لمسح الرمز", errCard: "أدخل رقم بطاقة صحيحًا", errExp: "أدخل تاريخ انتهاء صحيحًا (MM/YY)", errCvv: "أدخل CVV", errCardName: "أدخل الاسم على البطاقة", errBank: "اختر بنكك",
    processing: "جارٍ معالجة {a}", ps1: "جارٍ الاتصال ببنكك…", ps2: "جارٍ تفويض الدفع…", ps3: "جارٍ تأكيد الطلب…", dontClose: "يرجى عدم إغلاق هذه النافذة",
    success: "تم الدفع بنجاح!", sentTo: "مفتاح الترخيص في طريقه إلى {email} وواتساب {mobile}.",
    rProduct: "المنتج", rPlan: "الخطة", rCustomer: "العميل", rContact: "التواصل", rAddress: "العنوان", rPayment: "الدفع", rDate: "التاريخ", totalPaid: "إجمالي المدفوع",
    printReceipt: "طباعة / تنزيل الإيصال", contShop: "متابعة التسوق",
    tOrder: "تم تقديم الطلب بنجاح", tIdCopied: "تم نسخ رقم الطلب", tReceipt: "تم نسخ الإيصال",
    adminAccess: "دخول الإدارة", enterPin: "أدخل رمز PIN للإدارة من 4 أرقام", wrongPin: "رمز PIN غير صحيح، حاول مجددًا", unlock: "فتح لوحة الإدارة", demoPin: "رمز PIN التجريبي: 1234",
    badge: "مفاتيح من موزّع معتمد · توصيل لجميع أنحاء العالم", f3t: "فاتورة ضريبية", f3d: "تظهر ضريبة القيمة المضافة المحلية عند الدفع، مع إيصال قابل للتنزيل.", plusTax: "+ الضريبة", tax: "الضريبة ({r}%)", currency: "العملة", convert: "تحويل", approxNote: "مبلغ تقريبي · أسعار صرف تجريبية", chargedUsd: "يتم الخصم بالدولار الأمريكي؛ المبلغ المحلي تقريبي.", fCountry: "الدولة", aState: "الولاية", aProvince: "المقاطعة", aPrefecture: "المحافظة", aRegion: "المنطقة", aEmirate: "الإمارة", aCounty: "المقاطعة", pZip: "الرمز البريدي (ZIP)", pPostal: "الرمز البريدي", pPostcode: "الرمز البريدي", pCep: "CEP", optional: "اختياري", eRequired: "هذا الحقل مطلوب", ePostal: "صيغة غير صحيحة، مثال: {ex}", eMobile: "أدخل رقم جوال صحيحًا، مثل {ex}", upiIndia: "UPI والخدمات المصرفية عبر الإنترنت متاحة للعناوين في الهند فقط.",
    corpTag: "للشركات والمكاتب", corpTitle: "طلبات الشركات بالجملة", corpOff: "خصم {n}%", corpSub: "على {q}+ تراخيص للشركات والمدارس والمكاتب", corpB1: "فاتورة ضريبية باسم الشركة", corpB2: "طلب واحد لكل أجهزتك", corpB3: "دعم إعداد بأولوية", corpQuote: "اطلب عرض سعر بالجملة", corpHint: "أو اختر “طلب شركة” عند الدفع", coToggle: "طلب شركة / مكتب", coToggleSub: "خصم {n}% على {q}+ تراخيص", fCompany: "اسم الشركة", fTaxId: "الرقم الضريبي للشركة", coDiscount: "خصم الشركات ({n}%)", coUnlock: "أضف {k} تراخيص أخرى للحصول على خصم {n}%", qTitle: "طلب عرض سعر بالجملة", qSub: "أخبرنا بما تحتاجه. يرد فريق الشركات خلال 24 ساعة.", qContact: "الشخص المسؤول", qProduct: "المنتج", qQty: "عدد التراخيص", qMsg: "رسالة (اختياري)", qSend: "إرسال الطلب", qThanks: "تم استلام الطلب!", qThanksSub: "سنرسل عرض السعر إلى {email} خلال 24 ساعة.", qEst: "الإجمالي التقديري بعد خصم {n}%", qMin: "الحد الأدنى {q} تراخيص", rCompany: "الشركة",
    secureCheckout: "دفع آمن", weAccept: "نقبل", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "المتابعة عبر PayPal", paypalNote: "ستوافق على الدفع في نافذة PayPal.", walletNote: "ادفع ببطاقة محفوظة في Apple Pay أو Google Pay.", ps3ds: "تحقق 3-D Secure مع بنكك…", chargedIn: "سيتم خصم {a} بعملة {c}.", securedBy: "محمي بواسطة Razorpay · PCI DSS · 3-D Secure",
  },
  zh: {
    all: "全部", onePc: "1 台电脑", multi: "多设备", total: "全面安全", allProducts: "全部产品",
    adminPanel: "管理后台", ordersPlaced: "订单数", language: "语言",
    h1a: "正版杀毒软件许可证", h1b: "即时数字交付",
    heroP: "以最优价格购买 Quick Heal、Kaspersky、Bitdefender、Norton、McAfee 和 ESET 密钥。付款后几分钟内，许可证即通过电子邮件和 WhatsApp 送达。",
    searchPh: "搜索杀毒软件、品牌或功能…", search: "搜索",
    tr1: "100% 正版密钥", tr2: "5 分钟内交付", tr3: "安全支付", tr4: "安装支持",
    hcTitle: "许可证已送达", hcAgo: "2 分钟前", paid: "已付款", actKey: "激活密钥", sentEmail: "已发送至邮箱", sentWa: "已通过 WhatsApp 发送", illus: "交付通知示例", topRated: "高评分品牌",
    choose: "选择您的防护", countOf: "共 {t} 款，显示 {n} 款", matching: "匹配“{q}”", noMatch: "没有符合搜索条件的杀毒软件", clear: "清除筛选",
    off: "省 {n}%", inStock: "有货", outStock: "缺货", buyNow: "立即购买", unavailable: "暂时缺货",
    pc1: "1 台电脑", devices: "{n} 台设备", year1: "1 年", years: "{n} 年", lifetime: "永久",
    catTotal: "全面安全", catInternet: "网络安全", catAv: "杀毒软件",
    f1t: "即时交付", f1d: "付款后立即通过电子邮件和 WhatsApp 发送密钥。", f2t: "轻松激活", f2d: "分步安装指南和免费远程支持。",     foot: "演示商店 — 品牌名称归其所有者所有 · 支付为模拟",
    stDetails: "信息", stPayment: "支付", stDone: "完成",
    qty: "数量", each: "单价 {p}", subtotal: "小计", finalPay: "应付总额",
    custDetails: "客户信息", custSub: "许可证密钥将发送到此邮箱和 WhatsApp 号码。",
    fName: "姓名", fEmail: "电子邮箱", fMobile: "手机号码", fAddress: "详细地址", fCity: "城市", fState: "邦/省", fPin: "邮政编码", selState: "选择邦/省",
    phName: "例如：王伟", phStreet: "门牌号 / 公寓号、楼宇、街道、区域",
    eName: "请输入您的姓名", eEmail: "请输入有效邮箱，如 name@gmail.com", eStreet: "请输入门牌号和街道", eCity: "请输入城市", eState: "请选择邦/省", ePin: "6 位邮政编码",
    proceed: "前往支付", fixFields: "请修正标红的字段后继续。",
    back: "返回", demoMode: "演示模式", paying: "向 ShieldVault Store 付款", totalIncl: "总计（含税）",
    card: "银行卡", netbanking: "网上银行", payUpi: "使用 UPI 应用支付", scanWith: "使用 {app} 扫码", scanDesc: "打开任意 UPI 应用扫码支付 {a}", sampleQr: "示例二维码 — 非真实支付码", orUpi: "或输入 UPI ID",
    debitCredit: "借记卡 / 信用卡", nameOnCard: "持卡人姓名", cardNo: "卡号", cardHint: "演示：可使用测试卡号 4111 1111 1111 1111。卡片信息绝不保存。",
    popBanks: "常用银行", allBanks: "所有银行…", payNow: "立即支付 {a}", simulated: "模拟支付 · 本演示不会扣款",
    errUpi: "请输入有效的 UPI ID（如 name@okaxis），或留空以扫码", errCard: "请输入有效卡号", errExp: "请输入有效期 (MM/YY)", errCvv: "请输入 CVV", errCardName: "请输入持卡人姓名", errBank: "请选择银行",
    processing: "正在处理 {a}", ps1: "正在联系您的银行…", ps2: "正在授权付款…", ps3: "正在确认订单…", dontClose: "请勿关闭此窗口",
    success: "支付成功！", sentTo: "您的许可证密钥正在发送至 {email} 和 WhatsApp {mobile}。",
    rProduct: "产品", rPlan: "方案", rCustomer: "客户", rContact: "联系方式", rAddress: "地址", rPayment: "支付方式", rDate: "日期", totalPaid: "实付金额",
    printReceipt: "打印 / 下载收据", contShop: "继续购物",
    tOrder: "下单成功", tIdCopied: "订单号已复制", tReceipt: "收据已复制到剪贴板",
    adminAccess: "管理员登录", enterPin: "请输入 4 位管理员 PIN", wrongPin: "PIN 错误，请重试", unlock: "进入管理后台", demoPin: "演示 PIN：1234",
    badge: "授权经销商密钥 · 全球交付", f3t: "税务发票", f3d: "结账时显示当地增值税 / GST，并提供可下载收据。", plusTax: "+ 税", tax: "税费 ({r}%)", currency: "货币", convert: "换算", approxNote: "约合金额 · 示例汇率", chargedUsd: "以美元扣款；当地货币金额仅供参考。", fCountry: "国家/地区", aState: "州", aProvince: "省份", aPrefecture: "都道府县", aRegion: "地区", aEmirate: "酋长国", aCounty: "郡", pZip: "ZIP 邮编", pPostal: "邮政编码", pPostcode: "邮编", pCep: "CEP 邮编", optional: "选填", eRequired: "此项为必填", ePostal: "格式不正确，例如 {ex}", eMobile: "请输入有效手机号，例如 {ex}", upiIndia: "UPI 和网上银行仅适用于印度地址。",
    corpTag: "面向企业和办公室", corpTitle: "企业批量订购", corpOff: "{n}% 折扣", corpSub: "企业、学校和办公室购买 {q}+ 个许可证即可享受", corpB1: "企业抬头税务发票（GST / VAT）", corpB2: "一个订单覆盖所有电脑", corpB3: "优先安装支持", corpQuote: "获取批量报价", corpHint: "或在结账时勾选“企业订单”", coToggle: "企业 / 办公室订单", coToggleSub: "{q}+ 个许可证享 {n}% 折扣", fCompany: "公司名称", fTaxId: "公司税号（GSTIN / VAT）", coDiscount: "企业折扣（{n}%）", coUnlock: "再添加 {k} 个许可证即可享 {n}% 折扣", qTitle: "申请批量报价", qSub: "告诉我们您的需求，企业团队将在 24 小时内回复。", qContact: "联系人", qProduct: "产品", qQty: "许可证数量", qMsg: "留言（选填）", qSend: "提交申请", qThanks: "已收到您的申请！", qThanksSub: "我们将在 24 小时内把报价发送至 {email}。", qEst: "{n}% 折扣后的预估总价", qMin: "最少 {q} 个许可证", rCompany: "公司",
    secureCheckout: "安全结账", weAccept: "我们接受", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "使用 PayPal 继续", paypalNote: "您将在 PayPal 窗口中确认付款。", walletNote: "使用 Apple Pay 或 Google Pay 中保存的卡付款。", ps3ds: "正在与您的银行进行 3-D Secure 验证…", chargedIn: "将以 {c} 扣款 {a}。", securedBy: "由 Razorpay 保障 · PCI DSS · 3-D Secure",
  },
  es: {
    all: "Todos", onePc: "1 PC", multi: "Multidispositivo", total: "Seguridad total", allProducts: "Todos los productos",
    adminPanel: "Panel de administración", ordersPlaced: "Pedidos", language: "Idioma",
    h1a: "Licencias antivirus originales", h1b: "Entrega digital instantánea",
    heroP: "Compra claves de Quick Heal, Kaspersky, Bitdefender, Norton, McAfee y ESET al mejor precio. Tu licencia llega por correo y WhatsApp a los pocos minutos del pago.",
    searchPh: "Busca antivirus, marca o función…", search: "Buscar",
    tr1: "Claves 100% originales", tr2: "Entrega en 5 min", tr3: "Pagos seguros", tr4: "Ayuda con la instalación",
    hcTitle: "Licencia entregada", hcAgo: "hace 2 min", paid: "PAGADO", actKey: "Clave de activación", sentEmail: "Enviada por correo", sentWa: "Enviada por WhatsApp", illus: "Ilustración de una notificación de entrega", topRated: "Marcas mejor valoradas",
    choose: "Elige tu protección", countOf: "{n} de {t} productos", matching: "que coinciden con “{q}”", noMatch: "Ningún antivirus coincide con tu búsqueda", clear: "Quitar filtros",
    off: "{n}% DTO.", inStock: "En stock", outStock: "Agotado", buyNow: "Comprar ahora", unavailable: "No disponible",
    pc1: "1 PC", devices: "{n} dispositivos", year1: "1 año", years: "{n} años", lifetime: "De por vida",
    catTotal: "Seguridad total", catInternet: "Seguridad de Internet", catAv: "Antivirus",
    f1t: "Entrega inmediata", f1d: "Las claves se envían por correo y WhatsApp justo después del pago.", f2t: "Activación sencilla", f2d: "Guía de instalación paso a paso y soporte remoto gratuito.",     foot: "Tienda de demostración — las marcas pertenecen a sus dueños · Los pagos son simulados",
    stDetails: "Datos", stPayment: "Pago", stDone: "Listo",
    qty: "Cantidad", each: "{p} c/u", subtotal: "Subtotal", finalPay: "Total a pagar",
    custDetails: "Datos del cliente", custSub: "Tu clave de licencia se enviará a este correo y número de WhatsApp.",
    fName: "Nombre completo", fEmail: "Correo electrónico", fMobile: "Número de móvil", fAddress: "Dirección completa", fCity: "Ciudad", fState: "Estado", fPin: "Código postal", selState: "Selecciona estado",
    phName: "p. ej. Carlos García", phStreet: "N.º de casa / piso, edificio, calle, zona",
    eName: "Introduce tu nombre completo", eEmail: "Introduce un correo válido, p. ej. name@gmail.com", eStreet: "Introduce número y calle", eCity: "Introduce la ciudad", eState: "Selecciona el estado", ePin: "Código postal de 6 dígitos",
    proceed: "Continuar al pago", fixFields: "Corrige los campos marcados para continuar.",
    back: "Atrás", demoMode: "Modo demo", paying: "Pagando a ShieldVault Store", totalIncl: "Total (impuestos incl.)",
    card: "Tarjeta", netbanking: "Banca en línea", payUpi: "Paga con una app UPI", scanWith: "Escanea con {app}", scanDesc: "Abre cualquier app UPI y escanea para pagar {a}", sampleQr: "QR de ejemplo — no es un código de pago real", orUpi: "o introduce tu UPI ID",
    debitCredit: "Débito / Crédito", nameOnCard: "Nombre en la tarjeta", cardNo: "Número de tarjeta", cardHint: "Demo: usa un número de prueba como 4111 1111 1111 1111. Los datos de la tarjeta nunca se guardan.",
    popBanks: "Bancos populares", allBanks: "Todos los bancos…", payNow: "Pagar {a} ahora", simulated: "Pago simulado · no se cobra dinero en esta demo",
    errUpi: "Introduce un UPI ID válido (p. ej. name@okaxis) o déjalo vacío para escanear el QR", errCard: "Introduce un número de tarjeta válido", errExp: "Introduce una caducidad válida (MM/AA)", errCvv: "Introduce el CVV", errCardName: "Introduce el nombre de la tarjeta", errBank: "Selecciona tu banco",
    processing: "Procesando {a}", ps1: "Contactando con tu banco…", ps2: "Autorizando el pago…", ps3: "Confirmando el pedido…", dontClose: "No cierres esta ventana",
    success: "¡Pago realizado!", sentTo: "Tu clave de licencia va de camino a {email} y al WhatsApp {mobile}.",
    rProduct: "Producto", rPlan: "Plan", rCustomer: "Cliente", rContact: "Contacto", rAddress: "Dirección", rPayment: "Pago", rDate: "Fecha", totalPaid: "Total pagado",
    printReceipt: "Imprimir / descargar recibo", contShop: "Seguir comprando",
    tOrder: "Pedido realizado con éxito", tIdCopied: "ID de pedido copiado", tReceipt: "Recibo copiado al portapapeles",
    adminAccess: "Acceso de administrador", enterPin: "Introduce tu PIN de administrador de 4 dígitos", wrongPin: "PIN incorrecto, inténtalo de nuevo", unlock: "Abrir panel de administración", demoPin: "PIN de demo: 1234",
    badge: "Claves de distribuidor autorizado · Envío a todo el mundo", f3t: "Factura con impuestos", f3d: "El IVA / GST local se muestra al pagar, con recibo descargable.", plusTax: "+ impuestos", tax: "Impuestos ({r}%)", currency: "Moneda", convert: "Convertir", approxNote: "Importe aproximado · tipos de cambio de ejemplo", chargedUsd: "El cargo se hace en USD; el importe local es aproximado.", fCountry: "País", aState: "Estado", aProvince: "Provincia", aPrefecture: "Prefectura", aRegion: "Región", aEmirate: "Emirato", aCounty: "Condado", pZip: "Código ZIP", pPostal: "Código postal", pPostcode: "Código postal", pCep: "CEP", optional: "opcional", eRequired: "Este campo es obligatorio", ePostal: "Formato no válido, p. ej. {ex}", eMobile: "Introduce un móvil válido, p. ej. {ex}", upiIndia: "UPI y la banca en línea solo están disponibles para direcciones en India.",
    corpTag: "Para empresas y oficinas", corpTitle: "Pedidos corporativos por volumen", corpOff: "{n}% DTO.", corpSub: "En {q}+ licencias para empresas, colegios y oficinas", corpB1: "Factura a nombre de la empresa (IVA)", corpB2: "Un solo pedido para todos tus equipos", corpB3: "Soporte de instalación prioritario", corpQuote: "Pedir presupuesto", corpHint: "O marca “Pedido de empresa” al pagar", coToggle: "Pedido de empresa / oficina", coToggleSub: "{n}% de descuento en {q}+ licencias", fCompany: "Nombre de la empresa", fTaxId: "NIF / CIF de la empresa", coDiscount: "Descuento corporativo ({n}%)", coUnlock: "Añade {k} licencias más para obtener un {n}% de descuento", qTitle: "Solicitar presupuesto por volumen", qSub: "Cuéntanos qué necesitas. Nuestro equipo corporativo responde en 24 horas.", qContact: "Persona de contacto", qProduct: "Producto", qQty: "Número de licencias", qMsg: "Mensaje (opcional)", qSend: "Enviar solicitud", qThanks: "¡Solicitud recibida!", qThanksSub: "Enviaremos un presupuesto a {email} en 24 horas.", qEst: "Total estimado con {n}% de descuento", qMin: "Mínimo {q} licencias", rCompany: "Empresa",
    secureCheckout: "Pago seguro", weAccept: "Aceptamos", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Continuar con PayPal", paypalNote: "Aprobarás el pago en una ventana de PayPal.", walletNote: "Paga con una tarjeta guardada en Apple Pay o Google Pay.", ps3ds: "Verificación 3-D Secure con tu banco…", chargedIn: "Se te cobrará {a} en {c}.", securedBy: "Protegido por Razorpay · PCI DSS · 3-D Secure",
  },
  fr: {
    all: "Tous", onePc: "1 PC", multi: "Multi-appareils", total: "Sécurité totale", allProducts: "Tous les produits",
    adminPanel: "Administration", ordersPlaced: "Commandes", language: "Langue",
    h1a: "Licences antivirus authentiques", h1b: "Livraison numérique instantanée",
    heroP: "Achetez des clés Quick Heal, Kaspersky, Bitdefender, Norton, McAfee et ESET au meilleur prix. Votre licence arrive par e-mail et WhatsApp quelques minutes après le paiement.",
    searchPh: "Rechercher un antivirus, une marque ou une fonction…", search: "Rechercher",
    tr1: "Clés 100 % authentiques", tr2: "Livraison en 5 min", tr3: "Paiements sécurisés", tr4: "Aide à l'installation",
    hcTitle: "Licence livrée", hcAgo: "il y a 2 min", paid: "PAYÉ", actKey: "Clé d'activation", sentEmail: "Envoyée par e-mail", sentWa: "Envoyée sur WhatsApp", illus: "Illustration d'une notification de livraison", topRated: "Marques les mieux notées",
    choose: "Choisissez votre protection", countOf: "{n} sur {t} produits", matching: "correspondant à « {q} »", noMatch: "Aucun antivirus ne correspond à votre recherche", clear: "Effacer les filtres",
    off: "-{n} %", inStock: "En stock", outStock: "Rupture de stock", buyNow: "Acheter", unavailable: "Indisponible",
    pc1: "1 PC", devices: "{n} appareils", year1: "1 an", years: "{n} ans", lifetime: "À vie",
    catTotal: "Sécurité totale", catInternet: "Sécurité Internet", catAv: "Antivirus",
    f1t: "Livraison immédiate", f1d: "Les clés sont envoyées par e-mail et WhatsApp juste après le paiement.", f2t: "Activation facile", f2d: "Guide d'installation pas à pas et assistance à distance gratuite.",     foot: "Boutique de démonstration — les marques appartiennent à leurs propriétaires · Paiements simulés",
    stDetails: "Coordonnées", stPayment: "Paiement", stDone: "Terminé",
    qty: "Quantité", each: "{p} l'unité", subtotal: "Sous-total", finalPay: "Total à payer",
    custDetails: "Vos coordonnées", custSub: "Votre clé de licence sera envoyée à cet e-mail et à ce numéro WhatsApp.",
    fName: "Nom complet", fEmail: "Adresse e-mail", fMobile: "Numéro de mobile", fAddress: "Adresse complète", fCity: "Ville", fState: "État", fPin: "Code postal", selState: "Choisir l'état",
    phName: "ex. Julien Martin", phStreet: "N° de maison / appartement, immeuble, rue, quartier",
    eName: "Saisissez votre nom complet", eEmail: "Saisissez un e-mail valide, ex. name@gmail.com", eStreet: "Saisissez le n° et la rue", eCity: "Saisissez la ville", eState: "Choisissez l'état", ePin: "Code postal à 6 chiffres",
    proceed: "Passer au paiement", fixFields: "Corrigez les champs signalés pour continuer.",
    back: "Retour", demoMode: "Mode démo", paying: "Paiement à ShieldVault Store", totalIncl: "Total (TVA incl.)",
    card: "Carte", netbanking: "Banque en ligne", payUpi: "Payer avec une app UPI", scanWith: "Scanner avec {app}", scanDesc: "Ouvrez une app UPI et scannez pour payer {a}", sampleQr: "QR d'exemple — pas un vrai code de paiement", orUpi: "ou saisissez l'identifiant UPI",
    debitCredit: "Débit / Crédit", nameOnCard: "Nom sur la carte", cardNo: "Numéro de carte", cardHint: "Démo : utilisez un numéro de test comme 4111 1111 1111 1111. Les données de carte ne sont jamais enregistrées.",
    popBanks: "Banques populaires", allBanks: "Toutes les banques…", payNow: "Payer {a}", simulated: "Paiement simulé · aucun débit dans cette démo",
    errUpi: "Saisissez un identifiant UPI valide (ex. name@okaxis) ou laissez vide pour scanner le QR", errCard: "Saisissez un numéro de carte valide", errExp: "Saisissez une date d'expiration valide (MM/AA)", errCvv: "Saisissez le CVV", errCardName: "Saisissez le nom sur la carte", errBank: "Choisissez votre banque",
    processing: "Traitement de {a}", ps1: "Connexion à votre banque…", ps2: "Autorisation du paiement…", ps3: "Confirmation de la commande…", dontClose: "Merci de ne pas fermer cette fenêtre",
    success: "Paiement réussi !", sentTo: "Votre clé de licence est en route vers {email} et le WhatsApp {mobile}.",
    rProduct: "Produit", rPlan: "Formule", rCustomer: "Client", rContact: "Contact", rAddress: "Adresse", rPayment: "Paiement", rDate: "Date", totalPaid: "Total payé",
    printReceipt: "Imprimer / télécharger le reçu", contShop: "Continuer mes achats",
    tOrder: "Commande passée avec succès", tIdCopied: "N° de commande copié", tReceipt: "Reçu copié dans le presse-papiers",
    adminAccess: "Accès administrateur", enterPin: "Saisissez votre PIN administrateur à 4 chiffres", wrongPin: "PIN incorrect, réessayez", unlock: "Ouvrir l'administration", demoPin: "PIN de démo : 1234",
    badge: "Clés de revendeur agréé · Livraison dans le monde entier", f3t: "Facture avec taxes", f3d: "La TVA / GST locale est affichée au paiement, avec reçu téléchargeable.", plusTax: "+ taxes", tax: "Taxes ({r} %)", currency: "Devise", convert: "Convertir", approxNote: "Montant approximatif · taux de change d'exemple", chargedUsd: "Vous êtes débité en USD ; le montant local est approximatif.", fCountry: "Pays", aState: "État", aProvince: "Province", aPrefecture: "Préfecture", aRegion: "Région", aEmirate: "Émirat", aCounty: "Comté", pZip: "Code ZIP", pPostal: "Code postal", pPostcode: "Code postal", pCep: "CEP", optional: "facultatif", eRequired: "Ce champ est obligatoire", ePostal: "Format invalide, ex. {ex}", eMobile: "Saisissez un mobile valide, ex. {ex}", upiIndia: "UPI et la banque en ligne sont disponibles uniquement pour les adresses en Inde.",
    corpTag: "Pour entreprises et bureaux", corpTitle: "Commandes groupées entreprises", corpOff: "-{n} %", corpSub: "Dès {q} licences pour entreprises, écoles et bureaux", corpB1: "Facture au nom de l'entreprise (TVA)", corpB2: "Une seule commande pour tous vos postes", corpB3: "Assistance d'installation prioritaire", corpQuote: "Demander un devis", corpHint: "Ou cochez « Commande entreprise » au paiement", coToggle: "Commande entreprise / bureau", coToggleSub: "-{n} % dès {q} licences", fCompany: "Nom de l'entreprise", fTaxId: "N° de TVA de l'entreprise", coDiscount: "Remise entreprise ({n} %)", coUnlock: "Ajoutez {k} licences pour obtenir -{n} %", qTitle: "Demander un devis groupé", qSub: "Dites-nous ce dont vous avez besoin. Notre équipe entreprises répond sous 24 h.", qContact: "Personne à contacter", qProduct: "Produit", qQty: "Nombre de licences", qMsg: "Message (facultatif)", qSend: "Envoyer la demande", qThanks: "Demande reçue !", qThanksSub: "Nous enverrons un devis à {email} sous 24 heures.", qEst: "Total estimé après -{n} %", qMin: "Minimum {q} licences", rCompany: "Entreprise",
    secureCheckout: "Paiement sécurisé", weAccept: "Nous acceptons", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Continuer avec PayPal", paypalNote: "Vous validerez le paiement dans une fenêtre PayPal.", walletNote: "Payez avec une carte enregistrée dans Apple Pay ou Google Pay.", ps3ds: "Vérification 3-D Secure avec votre banque…", chargedIn: "Vous serez débité de {a} en {c}.", securedBy: "Sécurisé par Razorpay · PCI DSS · 3-D Secure",
  },
  de: {
    all: "Alle", onePc: "1 PC", multi: "Mehrere Geräte", total: "Komplettschutz", allProducts: "Alle Produkte",
    adminPanel: "Admin-Bereich", ordersPlaced: "Bestellungen", language: "Sprache",
    h1a: "Original Antivirus-Lizenzen", h1b: "Sofortige digitale Lieferung",
    heroP: "Kaufen Sie Schlüssel von Quick Heal, Kaspersky, Bitdefender, Norton, McAfee und ESET zum besten Preis. Ihre Lizenz kommt wenige Minuten nach der Zahlung per E-Mail und WhatsApp.",
    searchPh: "Antivirus, Marke oder Funktion suchen…", search: "Suchen",
    tr1: "100 % Original-Schlüssel", tr2: "Lieferung in 5 Min.", tr3: "Sichere Zahlung", tr4: "Installationshilfe",
    hcTitle: "Lizenz geliefert", hcAgo: "vor 2 Min.", paid: "BEZAHLT", actKey: "Aktivierungsschlüssel", sentEmail: "Per E-Mail gesendet", sentWa: "Per WhatsApp gesendet", illus: "Beispiel einer Liefermitteilung", topRated: "Bestbewertete Marken",
    choose: "Wählen Sie Ihren Schutz", countOf: "{n} von {t} Produkten", matching: "passend zu „{q}“", noMatch: "Kein Antivirus passt zu Ihrer Suche", clear: "Filter zurücksetzen",
    off: "{n} % RABATT", inStock: "Auf Lager", outStock: "Ausverkauft", buyNow: "Jetzt kaufen", unavailable: "Derzeit nicht verfügbar",
    pc1: "1 PC", devices: "{n} Geräte", year1: "1 Jahr", years: "{n} Jahre", lifetime: "Lebenslang",
    catTotal: "Komplettschutz", catInternet: "Internet Security", catAv: "Antivirus",
    f1t: "Sofortige Lieferung", f1d: "Schlüssel werden direkt nach der Zahlung per E-Mail und WhatsApp gesendet.", f2t: "Einfache Aktivierung", f2d: "Schritt-für-Schritt-Anleitung und kostenloser Fernsupport.",     foot: "Demo-Shop — Markennamen gehören ihren Inhabern · Zahlungen sind simuliert",
    stDetails: "Daten", stPayment: "Zahlung", stDone: "Fertig",
    qty: "Menge", each: "je {p}", subtotal: "Zwischensumme", finalPay: "Zu zahlen",
    custDetails: "Kundendaten", custSub: "Ihr Lizenzschlüssel wird an diese E-Mail und WhatsApp-Nummer gesendet.",
    fName: "Vollständiger Name", fEmail: "E-Mail-Adresse", fMobile: "Handynummer", fAddress: "Vollständige Adresse", fCity: "Stadt", fState: "Bundesstaat", fPin: "Postleitzahl", selState: "Bundesstaat wählen",
    phName: "z. B. Max Müller", phStreet: "Haus-/Wohnungsnr., Gebäude, Straße, Viertel",
    eName: "Bitte vollständigen Namen eingeben", eEmail: "Bitte gültige E-Mail eingeben, z. B. name@gmail.com", eStreet: "Bitte Hausnr. und Straße eingeben", eCity: "Bitte Stadt eingeben", eState: "Bitte Bundesstaat wählen", ePin: "6-stellige Postleitzahl",
    proceed: "Weiter zur Zahlung", fixFields: "Bitte korrigieren Sie die markierten Felder.",
    back: "Zurück", demoMode: "Demomodus", paying: "Zahlung an ShieldVault Store", totalIncl: "Gesamt (inkl. Steuer)",
    card: "Karte", netbanking: "Onlinebanking", payUpi: "Mit UPI-App bezahlen", scanWith: "Mit {app} scannen", scanDesc: "Öffnen Sie eine UPI-App und scannen Sie, um {a} zu zahlen", sampleQr: "Beispiel-QR — kein echter Zahlungscode", orUpi: "oder UPI-ID eingeben",
    debitCredit: "Debit / Kredit", nameOnCard: "Name auf der Karte", cardNo: "Kartennummer", cardHint: "Demo: Testnummer wie 4111 1111 1111 1111 verwenden. Kartendaten werden nie gespeichert.",
    popBanks: "Beliebte Banken", allBanks: "Alle Banken…", payNow: "{a} jetzt zahlen", simulated: "Simulierte Zahlung · in dieser Demo wird nichts abgebucht",
    errUpi: "Gültige UPI-ID eingeben (z. B. name@okaxis) oder leer lassen, um den QR zu scannen", errCard: "Gültige Kartennummer eingeben", errExp: "Gültiges Ablaufdatum eingeben (MM/JJ)", errCvv: "CVV eingeben", errCardName: "Namen auf der Karte eingeben", errBank: "Bank auswählen",
    processing: "{a} wird verarbeitet", ps1: "Verbindung zu Ihrer Bank…", ps2: "Zahlung wird autorisiert…", ps3: "Bestellung wird bestätigt…", dontClose: "Bitte schließen Sie dieses Fenster nicht",
    success: "Zahlung erfolgreich!", sentTo: "Ihr Lizenzschlüssel ist unterwegs an {email} und WhatsApp {mobile}.",
    rProduct: "Produkt", rPlan: "Tarif", rCustomer: "Kunde", rContact: "Kontakt", rAddress: "Adresse", rPayment: "Zahlung", rDate: "Datum", totalPaid: "Bezahlt",
    printReceipt: "Beleg drucken / herunterladen", contShop: "Weiter einkaufen",
    tOrder: "Bestellung erfolgreich aufgegeben", tIdCopied: "Bestellnummer kopiert", tReceipt: "Beleg in die Zwischenablage kopiert",
    adminAccess: "Admin-Zugang", enterPin: "Geben Sie Ihre 4-stellige Admin-PIN ein", wrongPin: "Falsche PIN, bitte erneut versuchen", unlock: "Admin-Bereich öffnen", demoPin: "Demo-PIN: 1234",
    badge: "Schlüssel vom autorisierten Händler · Weltweite Lieferung", f3t: "Steuerrechnung", f3d: "Die lokale MwSt. / GST wird an der Kasse angezeigt, mit Beleg zum Herunterladen.", plusTax: "+ Steuer", tax: "Steuer ({r} %)", currency: "Währung", convert: "Umrechnen", approxNote: "Ungefährer Betrag · Beispiel-Wechselkurse", chargedUsd: "Abgerechnet wird in USD; der lokale Betrag ist ein Richtwert.", fCountry: "Land", aState: "Bundesstaat", aProvince: "Provinz", aPrefecture: "Präfektur", aRegion: "Region", aEmirate: "Emirat", aCounty: "Grafschaft", pZip: "ZIP-Code", pPostal: "Postleitzahl", pPostcode: "Postleitzahl", pCep: "CEP", optional: "optional", eRequired: "Pflichtfeld", ePostal: "Ungültiges Format, z. B. {ex}", eMobile: "Gültige Handynummer eingeben, z. B. {ex}", upiIndia: "UPI und Onlinebanking sind nur für Adressen in Indien verfügbar.",
    corpTag: "Für Unternehmen & Büros", corpTitle: "Mengenbestellungen für Firmen", corpOff: "{n} % RABATT", corpSub: "Ab {q} Lizenzen für Firmen, Schulen und Büros", corpB1: "Rechnung auf den Firmennamen (USt.)", corpB2: "Eine Bestellung für alle Ihre PCs", corpB3: "Bevorzugter Installations-Support", corpQuote: "Mengenangebot anfordern", corpHint: "Oder an der Kasse „Firmenbestellung“ wählen", coToggle: "Firmen- / Bürobestellung", coToggleSub: "{n} % Rabatt ab {q} Lizenzen", fCompany: "Firmenname", fTaxId: "USt-IdNr. der Firma", coDiscount: "Firmenrabatt ({n} %)", coUnlock: "Noch {k} Lizenzen für {n} % Rabatt hinzufügen", qTitle: "Mengenangebot anfordern", qSub: "Sagen Sie uns, was Sie brauchen. Unser Firmenteam antwortet innerhalb von 24 Stunden.", qContact: "Ansprechpartner", qProduct: "Produkt", qQty: "Anzahl Lizenzen", qMsg: "Nachricht (optional)", qSend: "Anfrage senden", qThanks: "Anfrage erhalten!", qThanksSub: "Wir senden innerhalb von 24 Stunden ein Angebot an {email}.", qEst: "Geschätzte Summe nach {n} % Rabatt", qMin: "Mindestens {q} Lizenzen", rCompany: "Firma",
    secureCheckout: "Sichere Kasse", weAccept: "Wir akzeptieren", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Weiter mit PayPal", paypalNote: "Sie bestätigen die Zahlung in einem PayPal-Fenster.", walletNote: "Mit einer in Apple Pay oder Google Pay gespeicherten Karte bezahlen.", ps3ds: "3-D-Secure-Prüfung bei Ihrer Bank…", chargedIn: "Ihnen werden {a} in {c} berechnet.", securedBy: "Gesichert durch Razorpay · PCI DSS · 3-D Secure",
  },
  ja: {
    all: "すべて", onePc: "PC 1台", multi: "複数デバイス", total: "総合セキュリティ", allProducts: "すべての製品",
    adminPanel: "管理パネル", ordersPlaced: "注文数", language: "言語",
    h1a: "正規ウイルス対策ライセンス", h1b: "即時デジタル配信",
    heroP: "Quick Heal、Kaspersky、Bitdefender、Norton、McAfee、ESET のキーをお得な価格で。お支払い後数分で、ライセンスがメールと WhatsApp に届きます。",
    searchPh: "ソフト名・ブランド・機能で検索…", search: "検索",
    tr1: "100% 正規キー", tr2: "5分以内にお届け", tr3: "安全なお支払い", tr4: "インストールサポート",
    hcTitle: "ライセンス配信済み", hcAgo: "2分前", paid: "支払済", actKey: "アクティベーションキー", sentEmail: "メールで送信済み", sentWa: "WhatsApp で送信済み", illus: "配信通知のイメージ", topRated: "高評価ブランド",
    choose: "保護プランを選ぶ", countOf: "{t} 件中 {n} 件", matching: "「{q}」に一致", noMatch: "検索に一致する製品はありません", clear: "絞り込みを解除",
    off: "{n}% OFF", inStock: "在庫あり", outStock: "在庫切れ", buyNow: "今すぐ購入", unavailable: "現在販売停止中",
    pc1: "PC 1台", devices: "{n} 台", year1: "1年", years: "{n}年", lifetime: "永久",
    catTotal: "総合セキュリティ", catInternet: "インターネットセキュリティ", catAv: "ウイルス対策",
    f1t: "即時配信", f1d: "お支払い直後にキーをメールと WhatsApp でお送りします。", f2t: "かんたん有効化", f2d: "手順付きインストールガイドと無料リモートサポート。",     foot: "デモストア — ブランド名は各所有者に帰属します · 決済はシミュレーションです",
    stDetails: "お客様情報", stPayment: "お支払い", stDone: "完了",
    qty: "数量", each: "1点 {p}", subtotal: "小計", finalPay: "お支払い総額",
    custDetails: "お客様情報", custSub: "ライセンスキーはこのメールと WhatsApp 番号に送信されます。",
    fName: "氏名", fEmail: "メールアドレス", fMobile: "携帯電話番号", fAddress: "住所", fCity: "市区町村", fState: "州", fPin: "郵便番号", selState: "州を選択",
    phName: "例：山田 太郎", phStreet: "番地・部屋番号、建物名、通り、地域",
    eName: "氏名を入力してください", eEmail: "有効なメールを入力してください（例：name@gmail.com）", eStreet: "番地と通りを入力してください", eCity: "市区町村を入力してください", eState: "州を選択してください", ePin: "6桁の郵便番号",
    proceed: "お支払いへ進む", fixFields: "赤く表示された項目を修正してください。",
    back: "戻る", demoMode: "デモモード", paying: "ShieldVault Store へのお支払い", totalIncl: "合計（税込）",
    card: "カード", netbanking: "ネットバンキング", payUpi: "UPI アプリで支払う", scanWith: "{app} でスキャン", scanDesc: "UPI アプリを開いてスキャンし、{a} を支払う", sampleQr: "サンプル QR — 実際の決済コードではありません", orUpi: "または UPI ID を入力",
    debitCredit: "デビット / クレジット", nameOnCard: "カード名義", cardNo: "カード番号", cardHint: "デモ：4111 1111 1111 1111 などのテスト番号をご利用ください。カード情報は保存されません。",
    popBanks: "主な銀行", allBanks: "すべての銀行…", payNow: "{a} を支払う", simulated: "シミュレーション決済 · このデモでは請求されません",
    errUpi: "有効な UPI ID（例：name@okaxis）を入力するか、空欄のまま QR をスキャンしてください", errCard: "有効なカード番号を入力してください", errExp: "有効期限を入力してください (MM/YY)", errCvv: "CVV を入力してください", errCardName: "カード名義を入力してください", errBank: "銀行を選択してください",
    processing: "{a} を処理中", ps1: "銀行に接続中…", ps2: "お支払いを承認中…", ps3: "ご注文を確定中…", dontClose: "このウィンドウを閉じないでください",
    success: "お支払い完了！", sentTo: "ライセンスキーを {email} と WhatsApp {mobile} にお送りしています。",
    rProduct: "製品", rPlan: "プラン", rCustomer: "お客様", rContact: "連絡先", rAddress: "住所", rPayment: "お支払い", rDate: "日時", totalPaid: "お支払い額",
    printReceipt: "領収書を印刷 / ダウンロード", contShop: "買い物を続ける",
    tOrder: "ご注文が完了しました", tIdCopied: "注文番号をコピーしました", tReceipt: "領収書をクリップボードにコピーしました",
    adminAccess: "管理者ログイン", enterPin: "4桁の管理者 PIN を入力", wrongPin: "PIN が違います。もう一度お試しください", unlock: "管理パネルを開く", demoPin: "デモ PIN：1234",
    badge: "正規販売店のライセンスキー · 世界中にお届け", f3t: "税込領収書", f3d: "現地の VAT / GST はお会計時に表示され、領収書をダウンロードできます。", plusTax: "+ 税", tax: "税 ({r}%)", currency: "通貨", convert: "換算", approxNote: "概算金額 · サンプル為替レート", chargedUsd: "お支払いは米ドルで請求されます。現地通貨の金額は目安です。", fCountry: "国・地域", aState: "州", aProvince: "省", aPrefecture: "都道府県", aRegion: "地域", aEmirate: "首長国", aCounty: "カウンティ", pZip: "ZIP コード", pPostal: "郵便番号", pPostcode: "郵便番号", pCep: "CEP", optional: "任意", eRequired: "必須項目です", ePostal: "形式が正しくありません（例：{ex}）", eMobile: "有効な携帯番号を入力してください（例：{ex}）", upiIndia: "UPI とネットバンキングはインドの住所のみご利用いただけます。",
    corpTag: "法人・オフィス向け", corpTitle: "法人向け一括購入", corpOff: "{n}% OFF", corpSub: "企業・学校・オフィスで {q} ライセンス以上のご購入", corpB1: "会社名義の税込請求書", corpB2: "1 回の注文で全 PC をカバー", corpB3: "優先セットアップサポート", corpQuote: "一括見積もりを依頼", corpHint: "またはお会計時に「法人注文」を選択", coToggle: "法人・オフィスでの注文", coToggleSub: "{q} ライセンス以上で {n}% OFF", fCompany: "会社名", fTaxId: "会社の税番号", coDiscount: "法人割引（{n}%）", coUnlock: "あと {k} ライセンスで {n}% OFF", qTitle: "一括見積もりの依頼", qSub: "ご要望をお知らせください。法人担当が 24 時間以内にご連絡します。", qContact: "ご担当者名", qProduct: "製品", qQty: "ライセンス数", qMsg: "メッセージ（任意）", qSend: "依頼を送信", qThanks: "ご依頼を受け付けました！", qThanksSub: "24 時間以内に {email} へお見積もりをお送りします。", qEst: "{n}% 割引後の概算合計", qMin: "最低 {q} ライセンス", rCompany: "会社名",
    secureCheckout: "安全なお支払い", weAccept: "ご利用可能", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "PayPal で続行", paypalNote: "PayPal のウィンドウでお支払いを承認します。", walletNote: "Apple Pay または Google Pay に登録したカードで支払います。", ps3ds: "カード会社で 3-D セキュア認証中…", chargedIn: "{c} で {a} が請求されます。", securedBy: "Razorpay による保護 · PCI DSS · 3-D セキュア",
  },
  ru: {
    all: "Все", onePc: "1 ПК", multi: "Несколько устройств", total: "Комплексная защита", allProducts: "Все товары",
    adminPanel: "Админ-панель", ordersPlaced: "Заказы", language: "Язык",
    h1a: "Лицензионные антивирусы", h1b: "Мгновенная цифровая доставка",
    heroP: "Покупайте ключи Quick Heal, Kaspersky, Bitdefender, Norton, McAfee и ESET по лучшей цене. Лицензия приходит на e-mail и в WhatsApp через несколько минут после оплаты.",
    searchPh: "Поиск антивируса, бренда или функции…", search: "Найти",
    tr1: "100% оригинальные ключи", tr2: "Доставка за 5 минут", tr3: "Безопасная оплата", tr4: "Помощь с установкой",
    hcTitle: "Лицензия доставлена", hcAgo: "2 мин назад", paid: "ОПЛАЧЕНО", actKey: "Ключ активации", sentEmail: "Отправлено на e-mail", sentWa: "Отправлено в WhatsApp", illus: "Пример уведомления о доставке", topRated: "Лучшие бренды",
    choose: "Выберите защиту", countOf: "{n} из {t} товаров", matching: "по запросу «{q}»", noMatch: "По вашему запросу ничего не найдено", clear: "Сбросить фильтры",
    off: "−{n}%", inStock: "В наличии", outStock: "Нет в наличии", buyNow: "Купить", unavailable: "Сейчас недоступно",
    pc1: "1 ПК", devices: (n) => `${n} ${ruPl(n, "устройство", "устройства", "устройств")}`, year1: "1 год", years: (n) => `${n} ${ruPl(n, "год", "года", "лет")}`, lifetime: "Бессрочно",
    catTotal: "Комплексная защита", catInternet: "Интернет-защита", catAv: "Антивирус",
    f1t: "Мгновенная доставка", f1d: "Ключи отправляются на e-mail и в WhatsApp сразу после оплаты.", f2t: "Простая активация", f2d: "Пошаговая инструкция и бесплатная удалённая поддержка.",     foot: "Демо-магазин — товарные знаки принадлежат их владельцам · Оплата имитируется",
    stDetails: "Данные", stPayment: "Оплата", stDone: "Готово",
    qty: "Количество", each: "{p} за шт.", subtotal: "Подытог", finalPay: "Итого к оплате",
    custDetails: "Данные покупателя", custSub: "Ключ лицензии будет отправлен на этот e-mail и номер WhatsApp.",
    fName: "Полное имя", fEmail: "E-mail", fMobile: "Номер телефона", fAddress: "Полный адрес", fCity: "Город", fState: "Штат", fPin: "Индекс", selState: "Выберите штат",
    phName: "напр. Иван Петров", phStreet: "Дом / квартира, здание, улица, район",
    eName: "Введите полное имя", eEmail: "Введите корректный e-mail, напр. name@gmail.com", eStreet: "Введите дом и улицу", eCity: "Введите город", eState: "Выберите штат", ePin: "6-значный индекс",
    proceed: "Перейти к оплате", fixFields: "Исправьте выделенные поля, чтобы продолжить.",
    back: "Назад", demoMode: "Демо-режим", paying: "Оплата ShieldVault Store", totalIncl: "Итого (с налогом)",
    card: "Карта", netbanking: "Интернет-банк", payUpi: "Оплата через UPI", scanWith: "Сканируйте в {app}", scanDesc: "Откройте любое UPI-приложение и отсканируйте, чтобы оплатить {a}", sampleQr: "Образец QR — не настоящий платёжный код", orUpi: "или введите UPI ID",
    debitCredit: "Дебетовая / кредитная", nameOnCard: "Имя на карте", cardNo: "Номер карты", cardHint: "Демо: используйте тестовый номер, напр. 4111 1111 1111 1111. Данные карты не сохраняются.",
    popBanks: "Популярные банки", allBanks: "Все банки…", payNow: "Оплатить {a}", simulated: "Имитация оплаты · в демо деньги не списываются",
    errUpi: "Введите корректный UPI ID (напр. name@okaxis) или оставьте пустым для QR", errCard: "Введите корректный номер карты", errExp: "Введите срок действия (ММ/ГГ)", errCvv: "Введите CVV", errCardName: "Введите имя на карте", errBank: "Выберите банк",
    processing: "Обработка {a}", ps1: "Связываемся с банком…", ps2: "Авторизация платежа…", ps3: "Подтверждаем заказ…", dontClose: "Пожалуйста, не закрывайте окно",
    success: "Оплата прошла успешно!", sentTo: "Ключ лицензии отправляется на {email} и в WhatsApp {mobile}.",
    rProduct: "Товар", rPlan: "Тариф", rCustomer: "Покупатель", rContact: "Контакты", rAddress: "Адрес", rPayment: "Оплата", rDate: "Дата", totalPaid: "Оплачено",
    printReceipt: "Печать / скачать чек", contShop: "Продолжить покупки",
    tOrder: "Заказ успешно оформлен", tIdCopied: "Номер заказа скопирован", tReceipt: "Чек скопирован в буфер обмена",
    adminAccess: "Вход для администратора", enterPin: "Введите 4-значный PIN администратора", wrongPin: "Неверный PIN, попробуйте ещё раз", unlock: "Открыть админ-панель", demoPin: "Демо-PIN: 1234",
    badge: "Ключи от авторизованного реселлера · Доставка по всему миру", f3t: "Счёт с налогом", f3d: "Местный НДС / GST показывается при оформлении, чек можно скачать.", plusTax: "+ налог", tax: "Налог ({r}%)", currency: "Валюта", convert: "Конвертировать", approxNote: "Примерная сумма · примерные курсы", chargedUsd: "Оплата списывается в USD; сумма в местной валюте примерная.", fCountry: "Страна", aState: "Штат", aProvince: "Провинция", aPrefecture: "Префектура", aRegion: "Регион", aEmirate: "Эмират", aCounty: "Графство", pZip: "ZIP-код", pPostal: "Почтовый индекс", pPostcode: "Почтовый индекс", pCep: "CEP", optional: "необязательно", eRequired: "Обязательное поле", ePostal: "Неверный формат, напр. {ex}", eMobile: "Введите корректный номер, напр. {ex}", upiIndia: "UPI и интернет-банк доступны только для адресов в Индии.",
    corpTag: "Для компаний и офисов", corpTitle: "Корпоративные оптовые заказы", corpOff: "−{n}%", corpSub: "От {q} лицензий для компаний, школ и офисов", corpB1: "Счёт на компанию (с НДС)", corpB2: "Один заказ на все компьютеры", corpB3: "Приоритетная помощь с установкой", corpQuote: "Запросить оптовую цену", corpHint: "Или отметьте «Заказ для компании» при оформлении", coToggle: "Заказ для компании / офиса", coToggleSub: "Скидка {n}% от {q} лицензий", fCompany: "Название компании", fTaxId: "ИНН / VAT компании", coDiscount: "Корпоративная скидка ({n}%)", coUnlock: "Добавьте ещё {k} лицензий для скидки {n}%", qTitle: "Запрос оптового предложения", qSub: "Расскажите, что вам нужно. Корпоративный отдел ответит в течение 24 часов.", qContact: "Контактное лицо", qProduct: "Товар", qQty: "Количество лицензий", qMsg: "Сообщение (необязательно)", qSend: "Отправить запрос", qThanks: "Запрос получен!", qThanksSub: "Мы отправим предложение на {email} в течение 24 часов.", qEst: "Примерная сумма со скидкой {n}%", qMin: "Минимум {q} лицензий", rCompany: "Компания",
    secureCheckout: "Безопасная оплата", weAccept: "Мы принимаем", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Продолжить с PayPal", paypalNote: "Вы подтвердите оплату в окне PayPal.", walletNote: "Оплатите картой, сохранённой в Apple Pay или Google Pay.", ps3ds: "Проверка 3-D Secure в вашем банке…", chargedIn: "С вас будет списано {a} в {c}.", securedBy: "Защищено Razorpay · PCI DSS · 3-D Secure",
  },
  pt: {
    all: "Todos", onePc: "1 PC", multi: "Multidispositivo", total: "Segurança total", allProducts: "Todos os produtos",
    adminPanel: "Painel admin", ordersPlaced: "Pedidos", language: "Idioma",
    h1a: "Licenças de antivírus originais", h1b: "Entrega digital instantânea",
    heroP: "Compre chaves Quick Heal, Kaspersky, Bitdefender, Norton, McAfee e ESET pelo melhor preço. Sua licença chega por e-mail e WhatsApp minutos após o pagamento.",
    searchPh: "Busque antivírus, marca ou recurso…", search: "Buscar",
    tr1: "Chaves 100% originais", tr2: "Entrega em 5 min", tr3: "Pagamento seguro", tr4: "Suporte de instalação",
    hcTitle: "Licença entregue", hcAgo: "há 2 min", paid: "PAGO", actKey: "Chave de ativação", sentEmail: "Enviada por e-mail", sentWa: "Enviada no WhatsApp", illus: "Ilustração de uma notificação de entrega", topRated: "Marcas mais bem avaliadas",
    choose: "Escolha sua proteção", countOf: "{n} de {t} produtos", matching: "para “{q}”", noMatch: "Nenhum antivírus corresponde à sua busca", clear: "Limpar filtros",
    off: "{n}% OFF", inStock: "Em estoque", outStock: "Esgotado", buyNow: "Comprar agora", unavailable: "Indisponível no momento",
    pc1: "1 PC", devices: "{n} dispositivos", year1: "1 ano", years: "{n} anos", lifetime: "Vitalícia",
    catTotal: "Segurança total", catInternet: "Segurança na internet", catAv: "Antivírus",
    f1t: "Entrega imediata", f1d: "As chaves são enviadas por e-mail e WhatsApp logo após o pagamento.", f2t: "Ativação fácil", f2d: "Guia de instalação passo a passo e suporte remoto grátis.",     foot: "Loja de demonstração — as marcas pertencem aos seus donos · Pagamentos simulados",
    stDetails: "Dados", stPayment: "Pagamento", stDone: "Concluído",
    qty: "Quantidade", each: "{p} cada", subtotal: "Subtotal", finalPay: "Total a pagar",
    custDetails: "Dados do cliente", custSub: "Sua chave de licença será enviada para este e-mail e número de WhatsApp.",
    fName: "Nome completo", fEmail: "E-mail", fMobile: "Celular", fAddress: "Endereço completo", fCity: "Cidade", fState: "Estado", fPin: "CEP", selState: "Selecione o estado",
    phName: "ex.: João Silva", phStreet: "Nº da casa / apto, prédio, rua, bairro",
    eName: "Digite seu nome completo", eEmail: "Digite um e-mail válido, ex.: name@gmail.com", eStreet: "Digite número e rua", eCity: "Digite a cidade", eState: "Selecione o estado", ePin: "CEP de 6 dígitos",
    proceed: "Ir para o pagamento", fixFields: "Corrija os campos destacados para continuar.",
    back: "Voltar", demoMode: "Modo demo", paying: "Pagando ShieldVault Store", totalIncl: "Total (com impostos)",
    card: "Cartão", netbanking: "Internet banking", payUpi: "Pague com app UPI", scanWith: "Escaneie com {app}", scanDesc: "Abra qualquer app UPI e escaneie para pagar {a}", sampleQr: "QR de exemplo — não é um código de pagamento real", orUpi: "ou digite o UPI ID",
    debitCredit: "Débito / Crédito", nameOnCard: "Nome no cartão", cardNo: "Número do cartão", cardHint: "Demo: use um número de teste como 4111 1111 1111 1111. Os dados do cartão nunca são salvos.",
    popBanks: "Bancos populares", allBanks: "Todos os bancos…", payNow: "Pagar {a} agora", simulated: "Pagamento simulado · nenhum valor é cobrado nesta demo",
    errUpi: "Digite um UPI ID válido (ex.: name@okaxis) ou deixe em branco para escanear o QR", errCard: "Digite um número de cartão válido", errExp: "Digite uma validade válida (MM/AA)", errCvv: "Digite o CVV", errCardName: "Digite o nome no cartão", errBank: "Selecione seu banco",
    processing: "Processando {a}", ps1: "Contatando seu banco…", ps2: "Autorizando pagamento…", ps3: "Confirmando pedido…", dontClose: "Não feche esta janela",
    success: "Pagamento aprovado!", sentTo: "Sua chave de licença está a caminho de {email} e do WhatsApp {mobile}.",
    rProduct: "Produto", rPlan: "Plano", rCustomer: "Cliente", rContact: "Contato", rAddress: "Endereço", rPayment: "Pagamento", rDate: "Data", totalPaid: "Total pago",
    printReceipt: "Imprimir / baixar recibo", contShop: "Continuar comprando",
    tOrder: "Pedido realizado com sucesso", tIdCopied: "Nº do pedido copiado", tReceipt: "Recibo copiado",
    adminAccess: "Acesso admin", enterPin: "Digite seu PIN de admin de 4 dígitos", wrongPin: "PIN incorreto, tente novamente", unlock: "Abrir painel admin", demoPin: "PIN de demo: 1234",
    badge: "Chaves de revendedor autorizado · Entrega mundial", f3t: "Nota fiscal", f3d: "O imposto local (IVA / GST) aparece no checkout, com recibo para baixar.", plusTax: "+ impostos", tax: "Impostos ({r}%)", currency: "Moeda", convert: "Converter", approxNote: "Valor aproximado · câmbio de exemplo", chargedUsd: "A cobrança é em USD; o valor local é aproximado.", fCountry: "País", aState: "Estado", aProvince: "Província", aPrefecture: "Prefeitura", aRegion: "Região", aEmirate: "Emirado", aCounty: "Condado", pZip: "Código ZIP", pPostal: "Código postal", pPostcode: "Código postal", pCep: "CEP", optional: "opcional", eRequired: "Campo obrigatório", ePostal: "Formato inválido, ex.: {ex}", eMobile: "Digite um celular válido, ex.: {ex}", upiIndia: "UPI e internet banking estão disponíveis apenas para endereços na Índia.",
    corpTag: "Para empresas e escritórios", corpTitle: "Pedidos corporativos em volume", corpOff: "{n}% OFF", corpSub: "Em {q}+ licenças para empresas, escolas e escritórios", corpB1: "Nota fiscal em nome da empresa", corpB2: "Um só pedido para todos os seus PCs", corpB3: "Suporte de instalação prioritário", corpQuote: "Pedir orçamento", corpHint: "Ou marque “Pedido de empresa” no checkout", coToggle: "Pedido de empresa / escritório", coToggleSub: "{n}% de desconto em {q}+ licenças", fCompany: "Nome da empresa", fTaxId: "CNPJ / ID fiscal da empresa", coDiscount: "Desconto corporativo ({n}%)", coUnlock: "Adicione mais {k} licenças para ganhar {n}% de desconto", qTitle: "Solicitar orçamento em volume", qSub: "Conte o que você precisa. Nossa equipe corporativa responde em até 24 horas.", qContact: "Pessoa de contato", qProduct: "Produto", qQty: "Número de licenças", qMsg: "Mensagem (opcional)", qSend: "Enviar solicitação", qThanks: "Solicitação recebida!", qThanksSub: "Enviaremos um orçamento para {email} em até 24 horas.", qEst: "Total estimado com {n}% de desconto", qMin: "Mínimo de {q} licenças", rCompany: "Empresa",
    secureCheckout: "Pagamento seguro", weAccept: "Aceitamos", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Continuar com PayPal", paypalNote: "Você aprovará o pagamento em uma janela do PayPal.", walletNote: "Pague com um cartão salvo no Apple Pay ou Google Pay.", ps3ds: "Verificação 3-D Secure com seu banco…", chargedIn: "Você será cobrado {a} em {c}.", securedBy: "Protegido pela Razorpay · PCI DSS · 3-D Secure",
  },
  id: {
    all: "Semua", onePc: "1 PC", multi: "Multi-Perangkat", total: "Total Security", allProducts: "Semua Produk",
    adminPanel: "Panel Admin", ordersPlaced: "Pesanan", language: "Bahasa",
    h1a: "Lisensi Antivirus Asli", h1b: "Pengiriman Digital Instan",
    heroP: "Beli kunci Quick Heal, Kaspersky, Bitdefender, Norton, McAfee, dan ESET dengan harga terbaik. Lisensi Anda tiba lewat email dan WhatsApp dalam hitungan menit setelah pembayaran.",
    searchPh: "Cari antivirus, merek, atau fitur…", search: "Cari",
    tr1: "Kunci 100% Asli", tr2: "Terkirim dalam 5 menit", tr3: "Pembayaran Aman", tr4: "Bantuan Instalasi",
    hcTitle: "Lisensi terkirim", hcAgo: "2 menit lalu", paid: "LUNAS", actKey: "Kunci aktivasi", sentEmail: "Dikirim ke email", sentWa: "Dikirim via WhatsApp", illus: "Ilustrasi notifikasi pengiriman", topRated: "Merek terbaik",
    choose: "Pilih perlindungan Anda", countOf: "{n} dari {t} produk", matching: "yang cocok dengan “{q}”", noMatch: "Tidak ada antivirus yang cocok", clear: "Hapus filter",
    off: "HEMAT {n}%", inStock: "Tersedia", outStock: "Stok habis", buyNow: "Beli Sekarang", unavailable: "Sedang tidak tersedia",
    pc1: "1 PC", devices: "{n} Perangkat", year1: "1 Tahun", years: "{n} Tahun", lifetime: "Seumur hidup",
    catTotal: "Total Security", catInternet: "Internet Security", catAv: "Antivirus",
    f1t: "Pengiriman instan", f1d: "Kunci dikirim lewat email dan WhatsApp segera setelah pembayaran.", f2t: "Aktivasi mudah", f2d: "Panduan instalasi langkah demi langkah dan dukungan jarak jauh gratis.",     foot: "Toko demo — nama merek milik pemiliknya · Pembayaran disimulasikan",
    stDetails: "Data", stPayment: "Pembayaran", stDone: "Selesai",
    qty: "Jumlah", each: "{p} per unit", subtotal: "Subtotal", finalPay: "Total bayar",
    custDetails: "Data pelanggan", custSub: "Kunci lisensi akan dikirim ke email dan nomor WhatsApp ini.",
    fName: "Nama Lengkap", fEmail: "Alamat Email", fMobile: "Nomor HP", fAddress: "Alamat Lengkap", fCity: "Kota", fState: "Negara bagian", fPin: "Kode pos", selState: "Pilih negara bagian",
    phName: "mis. Budi Santoso", phStreet: "No. rumah / unit, gedung, jalan, area",
    eName: "Masukkan nama lengkap", eEmail: "Masukkan email yang valid, mis. name@gmail.com", eStreet: "Masukkan no. rumah & jalan", eCity: "Masukkan kota", eState: "Pilih negara bagian", ePin: "Kode pos 6 digit",
    proceed: "Lanjut ke Pembayaran", fixFields: "Perbaiki kolom yang ditandai untuk melanjutkan.",
    back: "Kembali", demoMode: "Mode demo", paying: "Membayar ShieldVault Store", totalIncl: "Total (termasuk pajak)",
    card: "Kartu", netbanking: "Net Banking", payUpi: "Bayar dengan aplikasi UPI", scanWith: "Pindai dengan {app}", scanDesc: "Buka aplikasi UPI apa pun dan pindai untuk membayar {a}", sampleQr: "Contoh QR — bukan kode pembayaran asli", orUpi: "atau masukkan UPI ID",
    debitCredit: "Debit / Kredit", nameOnCard: "Nama pada kartu", cardNo: "Nomor kartu", cardHint: "Demo: gunakan nomor uji seperti 4111 1111 1111 1111. Data kartu tidak pernah disimpan.",
    popBanks: "Bank populer", allBanks: "Semua bank…", payNow: "Bayar {a} Sekarang", simulated: "Pembayaran simulasi · tidak ada uang yang ditagih di demo ini",
    errUpi: "Masukkan UPI ID yang valid (mis. name@okaxis) atau kosongkan untuk memindai QR", errCard: "Masukkan nomor kartu yang valid", errExp: "Masukkan masa berlaku yang valid (MM/YY)", errCvv: "Masukkan CVV", errCardName: "Masukkan nama pada kartu", errBank: "Pilih bank Anda",
    processing: "Memproses {a}", ps1: "Menghubungi bank Anda…", ps2: "Mengotorisasi pembayaran…", ps3: "Mengonfirmasi pesanan…", dontClose: "Jangan tutup jendela ini",
    success: "Pembayaran berhasil!", sentTo: "Kunci lisensi Anda sedang dikirim ke {email} dan WhatsApp {mobile}.",
    rProduct: "Produk", rPlan: "Paket", rCustomer: "Pelanggan", rContact: "Kontak", rAddress: "Alamat", rPayment: "Pembayaran", rDate: "Tanggal", totalPaid: "Total dibayar",
    printReceipt: "Cetak / Unduh Kuitansi", contShop: "Lanjut belanja",
    tOrder: "Pesanan berhasil dibuat", tIdCopied: "ID pesanan disalin", tReceipt: "Kuitansi disalin",
    adminAccess: "Akses admin", enterPin: "Masukkan PIN admin 4 digit", wrongPin: "PIN salah, coba lagi", unlock: "Buka Panel Admin", demoPin: "PIN demo: 1234",
    badge: "Kunci dari reseller resmi · Pengiriman ke seluruh dunia", f3t: "Faktur pajak", f3d: "PPN / GST lokal ditampilkan saat checkout, dengan kuitansi yang bisa diunduh.", plusTax: "+ pajak", tax: "Pajak ({r}%)", currency: "Mata uang", convert: "Konversi", approxNote: "Perkiraan jumlah · kurs contoh", chargedUsd: "Tagihan dalam USD; jumlah lokal hanya perkiraan.", fCountry: "Negara", aState: "Negara bagian", aProvince: "Provinsi", aPrefecture: "Prefektur", aRegion: "Wilayah", aEmirate: "Emirat", aCounty: "County", pZip: "Kode ZIP", pPostal: "Kode pos", pPostcode: "Kode pos", pCep: "CEP", optional: "opsional", eRequired: "Kolom ini wajib diisi", ePostal: "Format tidak valid, mis. {ex}", eMobile: "Masukkan nomor HP yang valid, mis. {ex}", upiIndia: "UPI dan Net Banking hanya tersedia untuk alamat di India.",
    corpTag: "Untuk perusahaan & kantor", corpTitle: "Pesanan massal korporat", corpOff: "HEMAT {n}%", corpSub: "Untuk {q}+ lisensi bagi perusahaan, sekolah, dan kantor", corpB1: "Faktur pajak atas nama perusahaan", corpB2: "Satu pesanan untuk semua PC Anda", corpB3: "Dukungan instalasi prioritas", corpQuote: "Minta penawaran massal", corpHint: "Atau centang “Pesanan perusahaan” saat checkout", coToggle: "Pesanan perusahaan / kantor", coToggleSub: "Diskon {n}% untuk {q}+ lisensi", fCompany: "Nama perusahaan", fTaxId: "NPWP / ID pajak perusahaan", coDiscount: "Diskon korporat ({n}%)", coUnlock: "Tambah {k} lisensi lagi untuk diskon {n}%", qTitle: "Minta penawaran massal", qSub: "Beri tahu kebutuhan Anda. Tim korporat kami membalas dalam 24 jam.", qContact: "Nama kontak", qProduct: "Produk", qQty: "Jumlah lisensi", qMsg: "Pesan (opsional)", qSend: "Kirim permintaan", qThanks: "Permintaan diterima!", qThanksSub: "Kami akan mengirim penawaran ke {email} dalam 24 jam.", qEst: "Perkiraan total setelah diskon {n}%", qMin: "Minimal {q} lisensi", rCompany: "Perusahaan",
    secureCheckout: "Checkout aman", weAccept: "Kami menerima", tabWallet: "Apple Pay / Google Pay", payPaypalBtn: "Lanjut dengan PayPal", paypalNote: "Anda akan menyetujui pembayaran di jendela PayPal.", walletNote: "Bayar dengan kartu yang tersimpan di Apple Pay atau Google Pay.", ps3ds: "Verifikasi 3-D Secure dengan bank Anda…", chargedIn: "Anda akan ditagih {a} dalam {c}.", securedBy: "Diamankan oleh Razorpay · PCI DSS · 3-D Secure",
  },
};

function makeT(lang) {
  const d = DICT[lang] || DICT.en;
  const meta = LANGS.find((l) => l.code === lang) || LANGS[0];
  const t = (k, v = {}) => {
    const s = d[k] ?? DICT.en[k] ?? k;
    if (typeof s === "function") return s(Number(v.n));
    return String(s).replace(/\{(\w+)\}/g, (m, x) => (v[x] !== undefined ? v[x] : m));
  };
  const dev = (n) => (Number(n) === 1 ? t("pc1") : t("devices", { n: Number(n) }));
  const val = (v) => {
    const m = /^(\d+)\s*Years?$/i.exec(v || "");
    if (m) return +m[1] === 1 ? t("year1") : t("years", { n: +m[1] });
    return /lifetime/i.test(v || "") ? t("lifetime") : v;
  };
  const cat = (c) => ({ "Total Security": t("catTotal"), "Internet Security": t("catInternet"), Antivirus: t("catAv") }[c] || c);
  return { t, dev, val, cat, lang, dir: meta.rtl ? "rtl" : "ltr", locale: meta.locale };
}
const LangCtx = createContext(null);
const useT = () => useContext(LangCtx) || { ...makeT("en"), setLang: () => {}, usd: (n) => String(n), conv: (n) => String(n), cur: "USD", setCur: () => {}, rates: { USD: 1 }, taxes: {}, corp: { ...DEFAULT_CORP }, pay: { chargeCurrencies: ["USD", "EUR", "GBP", "AED"] } };
/* Puts React nodes into a translated sentence: fill("Sent to {email}", { email: <b>..</b> }) */
const fill = (str, map) => str.split(/(\{\w+\})/).map((part, i) => {
  const m = /^\{(\w+)\}$/.exec(part);
  return m && map[m[1]] !== undefined ? <React.Fragment key={i}>{map[m[1]]}</React.Fragment> : part;
});
const detectLang = () => {
  const saved = load(LS_LANG, null);
  if (saved && DICT[saved]) return saved;
  const n = ((typeof navigator !== "undefined" && navigator.language) || "en").slice(0, 2).toLowerCase();
  return DICT[n] ? n : "en";
};

/* ---- Country flags (simplified inline SVG, 3:2) ---- */
const star = (cx, cy, r, rot = -90) => Array.from({ length: 10 }, (_, i) => {
  const a = ((rot + i * 36) * Math.PI) / 180, rr = i % 2 ? r * 0.382 : r;
  return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
}).join(" ");
const H3 = (a, b, c) => (<><rect width="30" height="20" fill={c} /><rect width="30" height="13.34" fill={b} /><rect width="30" height="6.67" fill={a} /></>);
const V3 = (a, b, c) => (<><rect width="30" height="20" fill={c} /><rect width="20" height="20" fill={b} /><rect width="10" height="20" fill={a} /></>);
const FLAG_ART = {
  us: (<>
    {Array.from({ length: 13 }, (_, i) => <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13 + 0.05} fill={i % 2 ? "#fff" : "#B22234"} />)}
    <rect width="12.5" height={(20 * 7) / 13} fill="#3C3B6E" />
    {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={1.6 + (i % 4) * 3.1} cy={1.6 + Math.floor(i / 4) * 3.4} r="0.55" fill="#fff" />)}
  </>),
  in: (<>{H3("#FF9933", "#FFFFFF", "#138808")}<circle cx="15" cy="10" r="2.5" fill="none" stroke="#000080" strokeWidth="0.55" /><circle cx="15" cy="10" r="0.6" fill="#000080" /></>),
  ae: (<>{H3("#00732F", "#FFFFFF", "#000000")}<rect width="7.5" height="20" fill="#FF0000" /></>),
  cn: (<><rect width="30" height="20" fill="#EE1C25" /><polygon points={star(5, 5, 3)} fill="#FFDE00" />
    {[[10, 2], [12, 4], [12, 7], [10, 9]].map(([x, y]) => <polygon key={x + "" + y} points={star(x, y, 1)} fill="#FFDE00" />)}</>),
  es: (<><rect width="30" height="20" fill="#AA151B" /><rect y="5" width="30" height="10" fill="#F1BF00" /></>),
  fr: V3("#002395", "#FFFFFF", "#ED2939"),
  de: H3("#000000", "#DD0000", "#FFCE00"),
  jp: (<><rect width="30" height="20" fill="#fff" /><circle cx="15" cy="10" r="6" fill="#BC002D" /></>),
  ru: H3("#FFFFFF", "#0039A6", "#D52B1E"),
  br: (<><rect width="30" height="20" fill="#009C3B" /><polygon points="15,2.2 27.5,10 15,17.8 2.5,10" fill="#FFDF00" /><circle cx="15" cy="10" r="4.4" fill="#002776" /><path d="M10.8 9.2 Q15 8 19.1 11" stroke="#fff" strokeWidth="0.7" fill="none" /></>),
  gb: (<><rect width="30" height="20" fill="#012169" /><path d="M0,0 30,20 M30,0 0,20" stroke="#fff" strokeWidth="4" /><path d="M0,0 30,20 M30,0 0,20" stroke="#C8102E" strokeWidth="1.4" />
    <path d="M15,0 V20 M0,10 H30" stroke="#fff" strokeWidth="6" /><path d="M15,0 V20 M0,10 H30" stroke="#C8102E" strokeWidth="3.4" /></>),
  eu: (<><rect width="30" height="20" fill="#003399" />{Array.from({ length: 12 }, (_, i) => { const a = (i * 30 * Math.PI) / 180; return <polygon key={i} points={star(15 + 6 * Math.sin(a), 10 - 6 * Math.cos(a), 1.05)} fill="#FFCC00" />; })}</>),
  id: (<><rect width="30" height="20" fill="#fff" /><rect width="30" height="10" fill="#CE1126" /></>),
};
function Flag({ c, className }) {
  return (
    <svg viewBox="0 0 30 20" preserveAspectRatio="none" aria-hidden="true" className={cx("shrink-0 overflow-hidden rounded-[3px] shadow-sm ring-1 ring-black/10", className)}>
      {FLAG_ART[c] || <rect width="30" height="20" fill="#cbd5e1" />}
    </svg>
  );
}

function LanguagePicker() {
  const { lang, setLang, t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const k = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h); window.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); window.removeEventListener("keydown", k); };
  }, [open]);
  const cur = LANGS.find((l) => l.code === lang) || LANGS[0];
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} title={t("language")}
        className={cx("flex h-10 items-center gap-2 rounded-xl border bg-white px-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200", open ? "border-indigo-300 ring-4 ring-indigo-100" : "border-slate-200")}>
        <Flag c={cur.flag} className="h-4 w-6" /><span className="hidden sm:inline">{cur.short}</span>
        <ChevronDown className={cx("h-4 w-4 text-slate-400 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="sv-pop fixed inset-x-3 top-16 z-50 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-2xl shadow-indigo-900/15 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[400px]">
          <div className="flex items-center gap-2 px-2.5 pb-2 pt-1 text-xs font-semibold text-slate-500"><Globe className="h-3.5 w-3.5" />{t("language")} · {LANGS.length}</div>
          <div role="listbox" className="grid max-h-[70vh] grid-cols-2 gap-1 overflow-y-auto">
            {LANGS.map((l) => (
              <button key={l.code} role="option" aria-selected={l.code === lang} onClick={() => { setLang(l.code); setOpen(false); }}
                className={cx("flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition", l.code === lang ? "bg-indigo-50 ring-1 ring-indigo-100" : "hover:bg-slate-50")}>
                <Flag c={l.flag} className="h-5 w-7" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-800" lang={l.code} dir={l.rtl ? "rtl" : "ltr"}>{l.native}</span>
                  <span className="block truncate text-[11px] text-slate-400">{l.english} · {l.country}</span>
                </span>
                {l.code === lang && <Check className="ms-auto h-4 w-4 shrink-0 text-indigo-600" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ===================== CURRENCIES, COUNTRIES & ADDRESS FORMATS =====================
 * Base currency is USD. Other currencies are shown as approximate conversions
 * using the rates below (editable in Admin → Rates). Each country defines its
 * own address standard: region list + label, postal-code pattern, phone format.
 * =================================================================================== */
const CURRENCIES = [
  { code: "USD", flag: "us" }, { code: "EUR", flag: "eu" }, { code: "GBP", flag: "gb" }, { code: "INR", flag: "in" },
  { code: "AED", flag: "ae" }, { code: "CNY", flag: "cn" }, { code: "JPY", flag: "jp" }, { code: "RUB", flag: "ru" },
  { code: "BRL", flag: "br" }, { code: "IDR", flag: "id" },
];
const CUR_FLAG = Object.fromEntries(CURRENCIES.map((c) => [c.code, c.flag]));
/* SAMPLE rates (1 USD = x). PRODUCTION: load from fx_rates table / your FX provider. */
const DEFAULT_RATES = { USD: 1, EUR: 0.92, GBP: 0.79, INR: 84.5, AED: 3.6725, CNY: 7.25, JPY: 152, RUB: 95, BRL: 5.6, IDR: 16000 };
/* SAMPLE tax rates (%) applied by billing country. PRODUCTION: confirm with your tax adviser. */
const DEFAULT_TAX = { US: 0, IN: 18, AE: 5, CN: 13, ES: 21, FR: 20, DE: 19, JP: 10, RU: 20, BR: 0, ID: 11, GB: 20 };
const LANG_CUR = { en: "USD", hi: "INR", mr: "INR", ar: "AED", zh: "CNY", es: "EUR", fr: "EUR", de: "EUR", ja: "JPY", ru: "RUB", pt: "BRL", id: "IDR" };
const LANG_COUNTRY = { en: "US", hi: "IN", mr: "IN", ar: "AE", zh: "CN", es: "ES", fr: "FR", de: "DE", ja: "JP", ru: "RU", pt: "BR", id: "ID" };
const COUNTRY_EN = { US: "United States", IN: "India", AE: "United Arab Emirates", CN: "China", ES: "Spain", FR: "France", DE: "Germany", JP: "Japan", RU: "Russia", BR: "Brazil", ID: "Indonesia", GB: "United Kingdom" };
const COUNTRY_FLAG = { US: "us", IN: "in", AE: "ae", CN: "cn", ES: "es", FR: "fr", DE: "de", JP: "jp", RU: "ru", BR: "br", ID: "id", GB: "gb" };

const US_STATES = ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","District of Columbia","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"];
const AE_EMIRATES = ["Abu Dhabi","Dubai","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"];
const CN_PROVINCES = ["Anhui","Beijing","Chongqing","Fujian","Gansu","Guangdong","Guangxi","Guizhou","Hainan","Hebei","Heilongjiang","Henan","Hubei","Hunan","Inner Mongolia","Jiangsu","Jiangxi","Jilin","Liaoning","Ningxia","Qinghai","Shaanxi","Shandong","Shanghai","Shanxi","Sichuan","Tianjin","Tibet","Xinjiang","Yunnan","Zhejiang"];
const ES_PROVINCES = ["A Coruña","Álava","Albacete","Alicante","Almería","Asturias","Ávila","Badajoz","Baleares","Barcelona","Bizkaia","Burgos","Cáceres","Cádiz","Cantabria","Castellón","Ceuta","Ciudad Real","Córdoba","Cuenca","Gipuzkoa","Girona","Granada","Guadalajara","Huelva","Huesca","Jaén","La Rioja","Las Palmas","León","Lleida","Lugo","Madrid","Málaga","Melilla","Murcia","Navarra","Ourense","Palencia","Pontevedra","Salamanca","Santa Cruz de Tenerife","Segovia","Sevilla","Soria","Tarragona","Teruel","Toledo","Valencia","Valladolid","Zamora","Zaragoza"];
const JP_PREFECTURES = ["Hokkaido","Aomori","Iwate","Miyagi","Akita","Yamagata","Fukushima","Ibaraki","Tochigi","Gunma","Saitama","Chiba","Tokyo","Kanagawa","Niigata","Toyama","Ishikawa","Fukui","Yamanashi","Nagano","Gifu","Shizuoka","Aichi","Mie","Shiga","Kyoto","Osaka","Hyogo","Nara","Wakayama","Tottori","Shimane","Okayama","Hiroshima","Yamaguchi","Tokushima","Kagawa","Ehime","Kochi","Fukuoka","Saga","Nagasaki","Kumamoto","Oita","Miyazaki","Kagoshima","Okinawa"];
const BR_STATES = ["Acre (AC)","Alagoas (AL)","Amapá (AP)","Amazonas (AM)","Bahia (BA)","Ceará (CE)","Distrito Federal (DF)","Espírito Santo (ES)","Goiás (GO)","Maranhão (MA)","Mato Grosso (MT)","Mato Grosso do Sul (MS)","Minas Gerais (MG)","Pará (PA)","Paraíba (PB)","Paraná (PR)","Pernambuco (PE)","Piauí (PI)","Rio de Janeiro (RJ)","Rio Grande do Norte (RN)","Rio Grande do Sul (RS)","Rondônia (RO)","Roraima (RR)","Santa Catarina (SC)","São Paulo (SP)","Sergipe (SE)","Tocantins (TO)"];
const ID_PROVINCES = ["Aceh","Bali","Banten","Bengkulu","DI Yogyakarta","DKI Jakarta","Gorontalo","Jambi","Jawa Barat","Jawa Tengah","Jawa Timur","Kalimantan Barat","Kalimantan Selatan","Kalimantan Tengah","Kalimantan Timur","Kalimantan Utara","Kepulauan Bangka Belitung","Kepulauan Riau","Lampung","Maluku","Maluku Utara","Nusa Tenggara Barat","Nusa Tenggara Timur","Papua","Papua Barat","Papua Barat Daya","Papua Pegunungan","Papua Selatan","Papua Tengah","Riau","Sulawesi Barat","Sulawesi Selatan","Sulawesi Tengah","Sulawesi Tenggara","Sulawesi Utara","Sumatera Barat","Sumatera Selatan","Sumatera Utara"];

/* region: { label (dictionary key), list | text, optional } · postal: { label, re, ex } | null
   phone: regex on national number without leading 0 · postalFirst: show postal code before region (Japan) */
const COUNTRIES = {
  US: { dial: "+1", phone: /^[2-9]\d{9}$/, phEx: "2025550123", region: { label: "aState", list: US_STATES }, postal: { label: "pZip", re: /^\d{5}(-\d{4})?$/, ex: "94105" } },
  IN: { dial: "+91", phone: /^[6-9]\d{9}$/, phEx: "9876543210", region: { label: "aState", list: STATES }, postal: { label: "fPin", re: /^[1-9]\d{5}$/, ex: "411001" } },
  AE: { dial: "+971", phone: /^5\d{8}$/, phEx: "501234567", region: { label: "aEmirate", list: AE_EMIRATES }, postal: null },
  CN: { dial: "+86", phone: /^1\d{10}$/, phEx: "13812345678", region: { label: "aProvince", list: CN_PROVINCES }, postal: { label: "pPostal", re: /^\d{6}$/, ex: "100000" } },
  ES: { dial: "+34", phone: /^[67]\d{8}$/, phEx: "612345678", region: { label: "aProvince", list: ES_PROVINCES }, postal: { label: "pPostal", re: /^\d{5}$/, ex: "28013" } },
  FR: { dial: "+33", phone: /^[67]\d{8}$/, phEx: "612345678", region: null, postal: { label: "pPostal", re: /^\d{5}$/, ex: "75008" } },
  DE: { dial: "+49", phone: /^1[5-7]\d{8,9}$/, phEx: "15123456789", region: null, postal: { label: "pPostal", re: /^\d{5}$/, ex: "10115" } },
  JP: { dial: "+81", phone: /^[789]0\d{8}$/, phEx: "9012345678", region: { label: "aPrefecture", list: JP_PREFECTURES }, postal: { label: "pPostal", re: /^\d{3}-?\d{4}$/, ex: "100-0001" }, postalFirst: true },
  RU: { dial: "+7", phone: /^9\d{9}$/, phEx: "9123456789", region: { label: "aRegion", text: true, ex: "Moscow" }, postal: { label: "pPostal", re: /^\d{6}$/, ex: "101000" } },
  BR: { dial: "+55", phone: /^[1-9]{2}9\d{8}$/, phEx: "11912345678", region: { label: "aState", list: BR_STATES }, postal: { label: "pCep", re: /^\d{5}-?\d{3}$/, ex: "01310-100" } },
  ID: { dial: "+62", phone: /^8\d{8,11}$/, phEx: "81234567890", region: { label: "aProvince", list: ID_PROVINCES }, postal: { label: "pPostal", re: /^\d{5}$/, ex: "10110" } },
  GB: { dial: "+44", phone: /^7\d{9}$/, phEx: "7700900123", region: { label: "aCounty", text: true, optional: true, ex: "Greater London" }, postal: { label: "pPostcode", re: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i, ex: "SW1A 1AA" } },
};
const normPhone = (v) => String(v || "").replace(/\D/g, "").replace(/^0+/, "");
const regionName = (code, locale = "en") => {
  try { return new Intl.DisplayNames([locale], { type: "region" }).of(code) || COUNTRY_EN[code] || code; } catch { return COUNTRY_EN[code] || code; }
};
const curName = (code, locale = "en") => {
  try { return new Intl.DisplayNames([locale], { type: "currency" }).of(code) || code; } catch { return code; }
};
/* Country-standard one-line address */
const formatAddress = (c, locale = "en") => {
  const code = c.country || "IN";
  const reg = c.region ?? c.state ?? "";
  const pc = c.postal ?? c.pincode ?? "";
  const cn = regionName(code, locale);
  if (code === "JP") return `〒${pc} ${reg} ${c.city} ${c.street}, ${cn}`;
  if (["FR", "DE", "ES", "ID", "BR", "RU", "CN"].includes(code)) return [c.street, [pc, c.city].filter(Boolean).join(" "), reg, cn].filter(Boolean).join(", ");
  return [c.street, c.city, [reg, pc].filter(Boolean).join(" "), cn].filter(Boolean).join(", ");
};

/* Navbar currency switcher */
function CurrencyPicker() {
  const { cur, setCur, rates, t, locale } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const k = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h); window.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); window.removeEventListener("keydown", k); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} title={t("currency")}
        className={cx("flex h-10 items-center gap-1.5 rounded-xl border bg-white px-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200", open ? "border-indigo-300 ring-4 ring-indigo-100" : "border-slate-200")}>
        <Coins className="h-4 w-4 text-indigo-500" /><span>{cur}</span>
        <ChevronDown className={cx("h-4 w-4 text-slate-400 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="sv-pop fixed inset-x-3 top-16 z-50 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-2xl shadow-indigo-900/15 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[360px]">
          <div className="flex items-center gap-2 px-2.5 pb-2 pt-1 text-xs font-semibold text-slate-500"><Coins className="h-3.5 w-3.5" />{t("currency")} · 1 USD =</div>
          <div role="listbox" className="max-h-[70vh] space-y-0.5 overflow-y-auto">
            {CURRENCIES.map((c) => (
              <button key={c.code} role="option" aria-selected={c.code === cur} onClick={() => { setCur(c.code); setOpen(false); }}
                className={cx("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition", c.code === cur ? "bg-indigo-50 ring-1 ring-indigo-100" : "hover:bg-slate-50")}>
                <Flag c={c.flag} className="h-5 w-7" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-800">{c.code}</span>
                  <span className="block truncate text-[11px] text-slate-400">{curName(c.code, locale)}</span>
                </span>
                <span dir="ltr" className="text-xs font-semibold tabular-nums text-slate-500">{fmtMoney(rates[c.code], c.code, locale)}</span>
                {c.code === cur && <Check className="h-4 w-4 shrink-0 text-indigo-600" />}
              </button>
            ))}
          </div>
          <p className="px-2.5 pb-1 pt-2 text-[11px] text-slate-400">{t("approxNote")}</p>
        </div>
      )}
    </div>
  );
}

/* Small "≈ local price" converter that sits beside a USD price */
function ConvertChip({ amount, className }) {
  const { cur, setCur, conv, t, locale } = useT();
  return (
    <label title={t("approxNote")} className={cx("relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50/70 px-2 py-1 text-xs font-semibold text-indigo-700 transition hover:border-indigo-200 hover:bg-indigo-50 focus-within:ring-4 focus-within:ring-indigo-100", className)}>
      <RefreshCw className="h-3 w-3" />
      <span dir="ltr" className="tabular-nums">{cur === "USD" ? t("convert") : <>≈ {conv(amount)}</>}</span>
      <Flag c={CUR_FLAG[cur]} className="h-3 w-[18px]" />
      <span>{cur}</span>
      <ChevronDown className="h-3 w-3 opacity-60" />
      <select value={cur} onChange={(e) => setCur(e.target.value)} aria-label={t("currency")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {curName(c.code, locale)}</option>)}
      </select>
    </label>
  );
}

/* ----------------------------- UI BITS ----------------------------- */
const inputCls = (err) => cx(
  "w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-800 placeholder:text-slate-400 outline-none transition",
  "focus:ring-4", err ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100" : "border-slate-200 focus:border-indigo-400 focus:ring-indigo-100"
);

function Field({ label, sub, error, icon: Icon, required = true, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
        {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}{label}
        {sub && <span className="font-normal text-slate-400">({sub})</span>}{required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {error && <span className="mt-1 flex items-center gap-1 text-xs text-rose-600"><AlertCircle className="h-3 w-3" />{error}</span>}
    </label>
  );
}

function Banner({ p, tall, compact }) {
  const { dev, val } = useT();
  const [broken, setBroken] = useState(false);
  if (p.image && !broken)
    return <img src={p.image} alt={p.name} onError={() => setBroken(true)} className={cx("w-full object-cover", tall ? "h-44" : "h-full")} />;
  return (
    <div className={cx("relative w-full overflow-hidden bg-gradient-to-br", GRADS[(p.grad ?? 0) % GRADS.length], tall ? "h-44" : "h-full")}>
      <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/15 blur-sm" />
      <div className="absolute -bottom-12 -left-6 h-36 w-36 rounded-full bg-black/10" />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        {compact ? (
          <><ShieldCheck className="h-7 w-7" /><div className="mt-1 max-w-full truncate px-1.5 text-xs font-bold">{p.brand}</div></>
        ) : (<>
        <div className="mb-2 grid h-14 w-14 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/40 backdrop-blur">
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="text-lg font-bold tracking-tight drop-shadow-sm">{p.brand}</div>
        <div className="text-xs font-medium text-white/85">{val(p.validity)} · {dev(p.devices)}</div>
        </>)}
      </div>
    </div>
  );
}

function Modal({ open, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && onClose && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-sm sm:items-center sm:p-4 sv-fade" onMouseDown={(e) => e.target === e.currentTarget && onClose && onClose()}>
      <div className={cx("sv-pop max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl shadow-indigo-900/20 ring-1 ring-slate-200 sm:rounded-3xl", wide ? "max-w-5xl" : "max-w-xl")}>
        {children}
      </div>
    </div>
  );
}

function Toasts({ items }) {
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {items.map((t) => (
        <div key={t.id} className="sv-pop flex items-center gap-2 rounded-full bg-slate-900/90 px-4 py-2 text-sm text-white shadow-lg backdrop-blur">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />{t.msg}
        </div>
      ))}
    </div>
  );
}

/* Decorative QR (demo only — a real UPI QR comes from Razorpay / your PSP) */
function FakeQR({ seed }) {
  const cells = useMemo(() => {
    let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const out = [];
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      if (finder) continue;
      s = (s * 1103515245 + 12345) >>> 0;
      if ((s >> 16) & 1) out.push([x, y]);
    }
    return out;
  }, [seed]);
  const F = ({ x, y }) => (<g><rect x={x} y={y} width="7" height="7" fill="#1e1b4b" /><rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" /><rect x={x + 2} y={y + 2} width="3" height="3" fill="#1e1b4b" /></g>);
  return (
    <svg viewBox="-1 -1 23 23" className="h-40 w-40 rounded-xl bg-white p-1" shapeRendering="crispEdges">
      <rect x="-1" y="-1" width="23" height="23" fill="#fff" />
      {cells.map(([x, y]) => <rect key={x + "-" + y} x={x} y={y} width="1" height="1" fill="#1e1b4b" />)}
      <F x={0} y={0} /><F x={14} y={0} /><F x={0} y={14} />
    </svg>
  );
}

/* ============================== APP ================================ */
const numMap = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v) || 0]));

export default function App() {
  const [products, setProducts] = useState(() => (LIVE ? [] : load(LS_PRODUCTS, SEED)));
  const [orders, setOrders] = useState(() => (LIVE ? [] : load(LS_ORDERS, [])));
  const [liveState, setLiveState] = useState(LIVE ? "loading" : "off"); // off | loading | ready | error
  const [ratesRaw, setRatesRaw] = useState(() => ({ ...DEFAULT_RATES, ...load(LS_RATES, {}) }));
  const [taxRaw, setTaxRaw] = useState(() => ({ ...DEFAULT_TAX, ...load(LS_TAX, {}) }));
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [buying, setBuying] = useState(null);
  const [route, setRoute] = useState(getRoute);
  const [authed, setAuthedRaw] = useState(() => { if (LIVE) return false; try { return sessionStorage.getItem("sv_admin") === "1"; } catch { return false; } });
  const setAuthed = (v) => { setAuthedRaw(v); if (LIVE) return; try { v ? sessionStorage.setItem("sv_admin", "1") : sessionStorage.removeItem("sv_admin"); } catch {} };
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quotes, setQuotes] = useState(() => (LIVE ? [] : load(LS_QUOTES, [])));
  const [corpRaw, setCorpRaw] = useState(() => ({ ...DEFAULT_CORP, ...(LIVE ? {} : load(LS_CORP, {})) }));
  const [payRaw, setPayRaw] = useState(() => ({ ...DEFAULT_PAY, ...(LIVE ? {} : load(LS_PAY, {})) }));
  const [toasts, setToasts] = useState([]);
  const [lang, setLangRaw] = useState(detectLang);
  const [cur, setCurRaw] = useState(() => { const c = load(LS_CUR, null); return c && DEFAULT_RATES[c] !== undefined ? c : LANG_CUR[detectLang()] || "USD"; });
  const setCur = (c) => { setCurRaw(c); save(LS_CUR, c); };
  const setLang = (l) => { setLangRaw(l); save(LS_LANG, l); setCur(LANG_CUR[l] || "USD"); };
  const rates = useMemo(() => numMap(ratesRaw), [ratesRaw]);
  const taxes = useMemo(() => numMap(taxRaw), [taxRaw]);
  const corp = useMemo(() => ({ discount: Math.min(90, Math.max(0, Number(corpRaw.discount) || 0)), minQty: Math.max(1, Math.round(Number(corpRaw.minQty) || 1)) }), [corpRaw]);
  const T = useMemo(() => makeT(lang), [lang]);
  const { t } = T;
  const ctx = {
    ...T, setLang, cur, setCur, rates, taxes, corp, pay: payRaw,
    usd: (n) => fmtMoney(n, "USD", T.locale),
    conv: (n, code = cur) => fmtMoney((Number(n) || 0) * (rates[code] || 0), code, T.locale),
  };
  const fl = (c) => ({ All: t("all"), "1 PC": t("onePc"), "Multi-Device": t("multi"), "Total Security": t("total") }[c] || c);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang; root.dir = T.dir;
    const fam = SCRIPT_FONT[lang];
    root.style.setProperty("--sf", fam ? `"${fam}"` : "system-ui");
    if (fam && !document.querySelector(`link[data-font="${fam}"]`)) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.dataset.font = fam;
      l.href = `https://fonts.googleapis.com/css2?family=${fam.replace(/ /g, "+")}:wght@400;500;600;700;800&display=swap`;
      document.head.appendChild(l);
    }
  }, [lang, T.dir]);

  // PRODUCTION: replace these effects with Supabase reads/writes, e.g.
  //   const { data } = await supabase.from("products").select("*").order("created_at");
  /* DEMO: keep everything in this browser */
  useEffect(() => { if (!LIVE) save(LS_PRODUCTS, products); }, [products]);
  useEffect(() => { if (!LIVE) save(LS_ORDERS, orders); }, [orders]);
  useEffect(() => { if (!LIVE) save(LS_RATES, ratesRaw); }, [ratesRaw]);
  useEffect(() => { if (!LIVE) save(LS_TAX, taxRaw); }, [taxRaw]);
  useEffect(() => { if (!LIVE) save(LS_QUOTES, quotes); }, [quotes]);
  useEffect(() => { if (!LIVE) save(LS_CORP, corpRaw); }, [corpRaw]);
  useEffect(() => { if (!LIVE) save(LS_PAY, payRaw); }, [payRaw]);

  /* LIVE: Supabase is the source of truth */
  const syncErr = (e) => toast("Could not save: " + (e.message || e));
  const prodSync = useRemoteSync({ enabled: authed, table: "products", items: products, toRow: (p) => ({ id: p.id, data: p }), onError: syncErr });
  const orderSync = useRemoteSync({ enabled: authed, table: "orders", items: orders, toRow: (o) => ({ status: o.status, data: o }), mode: "update", onError: syncErr });
  const quoteSync = useRemoteSync({ enabled: authed, table: "quotes", items: quotes, toRow: (q) => ({ id: q.id, status: q.status, data: q }), onError: syncErr });
  const settingsLoaded = useRef(!LIVE);
  useEffect(() => {
    if (!LIVE) return;
    (async () => {
      try {
        const [ps, st] = await Promise.all([db.products(), db.settings()]);
        prodSync.mark(ps); setProducts(ps);
        if (st) {
          if (st.rates) setRatesRaw({ ...DEFAULT_RATES, ...st.rates });
          if (st.taxes) setTaxRaw({ ...DEFAULT_TAX, ...st.taxes });
          if (st.corp) setCorpRaw({ ...DEFAULT_CORP, ...st.corp });
          if (st.pay) setPayRaw({ ...DEFAULT_PAY, ...st.pay });
        }
        settingsLoaded.current = true;
        setLiveState("ready");
      } catch (e) { console.error(e); setLiveState("error"); }
    })();
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session && data.session.user;
      if (u && (await db.isAdmin(u.id))) setAuthedRaw(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (!session) setAuthedRaw(false); });
    return () => sub.subscription.unsubscribe();
  }, []);
  const loadAdminData = async () => {
    try {
      const [os, qs] = await Promise.all([db.orders(), db.quotes()]);
      orderSync.mark(os); setOrders(os); quoteSync.mark(qs); setQuotes(qs);
    } catch (e) { toast("Could not load orders: " + (e.message || e)); }
  };
  useEffect(() => { if (LIVE && authed) loadAdminData(); }, [authed]);
  useEffect(() => {
    if (!LIVE || !authed || !settingsLoaded.current) return;
    const h = setTimeout(() => { db.saveSettings({ rates: ratesRaw, taxes: taxRaw, corp: corpRaw, pay: payRaw }).catch(syncErr); }, 700);
    return () => clearTimeout(h);
  }, [ratesRaw, taxRaw, corpRaw, payRaw, authed]);
  const liveLogin = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    if (!(await db.isAdmin(data.user.id))) { await supabase.auth.signOut(); return "This account is not an admin. Add it to the admins table (see README)."; }
    setAuthedRaw(true);
    return "";
  };
  const submitQuote = async (q) => { if (LIVE) await db.addQuote(q); else setQuotes((x) => [q, ...x]); };
  useEffect(() => {
    const f = () => setRoute(getRoute());
    window.addEventListener("hashchange", f); window.addEventListener("popstate", f);
    return () => { window.removeEventListener("hashchange", f); window.removeEventListener("popstate", f); };
  }, []);
  useEffect(() => { try { window.scrollTo(0, 0); } catch {} }, [route]);

  const toast = (msg) => {
    const id = uid();
    setToasts((x) => [...x, { id, msg }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 2600);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const f = filter === "All" ||
        (filter === "1 PC" && Number(p.devices) === 1) ||
        (filter === "Multi-Device" && Number(p.devices) > 1) ||
        (filter === "Total Security" && (p.category === "Total Security" || /total/i.test(p.name)));
      const s = !q || [p.name, p.brand, p.category, p.validity, ...(p.features || [])].join(" ").toLowerCase().includes(q);
      return f && s;
    });
  }, [products, filter, query]);

  const goStore = (f) => { if (f) setFilter(f); document.getElementById("store")?.scrollIntoView({ behavior: "smooth" }); };
  /* Separate admin page: #admin here, /admin or admin.yourdomain in production */
  const openAdmin = () => { if (getRoute() !== "admin") location.hash = "admin"; };
  const goStorefront = () => {
    try {
      if (location.hostname.startsWith("admin.")) { location.href = `${location.protocol}//${location.host.replace(/^admin\./, "")}/`; return; }
      if (/\/admin\/?$/.test(location.pathname)) history.pushState(null, "", location.pathname.replace(/\/admin\/?$/, "/") + location.search);
      else history.pushState(null, "", location.pathname + location.search);
    } catch {}
    setRoute("store");
  };
  const placeOrder = (order) => {
    // PRODUCTION: await supabase.from("orders").insert(order) after server-side Razorpay signature verification.
    setOrders((o) => [order, ...o]);
  };
  const sample = products[1] || products[0];
  /* Hero demo notification: new order ID + activation key every 15 seconds */
  const makeDemo = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let k = ""; for (let i = 0; i < 8; i++) k += A[Math.floor(Math.random() * A.length)]; return { id: newOrderId(), key: k }; };
  const [demo, setDemo] = useState(makeDemo);
  useEffect(() => { const h = setInterval(() => setDemo(makeDemo()), 15000); return () => clearInterval(h); }, []);

  if (route === "admin") return (
    <LangCtx.Provider value={ctx}>
      {authed ? (
        <AdminApp products={products} setProducts={setProducts} orders={orders} setOrders={setOrders} toast={toast}
          ratesRaw={ratesRaw} setRatesRaw={setRatesRaw} taxRaw={taxRaw} setTaxRaw={setTaxRaw} rates={rates}
          quotes={quotes} setQuotes={setQuotes} corpRaw={corpRaw} setCorpRaw={setCorpRaw}
          payRaw={payRaw} setPayRaw={setPayRaw} onRefresh={LIVE ? loadAdminData : null}
          onClose={goStorefront} onLogout={async () => { if (LIVE) await supabase.auth.signOut(); setAuthed(false); toast("Admin locked"); }} />
      ) : (
        <AdminLogin onOk={() => setAuthed(true)} onLiveLogin={LIVE ? liveLogin : null} onBack={goStorefront} />
      )}
      <Toasts items={toasts} />
    </LangCtx.Provider>
  );

  return (
    <LangCtx.Provider value={ctx}>
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased">
      {/* ------------------------- NAVBAR ------------------------- */}
      <header className="sticky top-0 z-40 border-b border-white/60 bg-white/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-3 sm:gap-3 sm:px-6">
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
              <Shield className="h-5 w-5" />
            </span>
            <span className="hidden text-start leading-tight min-[420px]:block">
              <span className="block font-display text-[17px] font-bold tracking-tight text-slate-900">ShieldVault</span>
              <span className="block text-[11px] font-medium text-slate-500">Store</span>
            </span>
          </button>
          <nav className="ms-6 hidden items-center gap-1 lg:flex">
            {["All", "1 PC", "Multi-Device", "Total Security"].map((c) => (
              <button key={c} onClick={() => goStore(c)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">{c === "All" ? t("allProducts") : fl(c)}</button>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
            <LanguagePicker />
            <CurrencyPicker />
            <button onClick={openAdmin} title={t("ordersPlaced")} className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600">
              <ShoppingBag className="h-5 w-5" />
              <span key={orders.length} className="sv-pop absolute -end-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-1 text-[11px] font-bold text-white ring-2 ring-white">{orders.length}</span>
            </button>
            <button onClick={openAdmin} className="flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[.98]">
              <LayoutDashboard className="h-4 w-4" /><span className="hidden md:inline">{t("adminPanel")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* -------------------------- HERO -------------------------- */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-200/60 via-violet-200/50 to-fuchsia-200/40 blur-3xl" />
          <div className="absolute right-0 top-40 h-64 w-64 rounded-full bg-emerald-200/40 blur-3xl" />
          <div className="sv-grid absolute inset-0 opacity-[.35]" />
        </div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-20 lg:pt-16 xl:grid-cols-[1fr_1.35fr]">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3 py-1 text-xs font-semibold text-indigo-700 shadow-sm backdrop-blur">
              <Globe className="h-3.5 w-3.5" /> {t("badge")}
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-5xl lg:text-[56px]">
              {t("h1a")}
              <span className="block bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">{t("h1b")}</span>
            </h1>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-slate-600">{t("heroP")}</p>
            <div className="mt-7 flex w-full items-center lg:max-w-xl gap-2 rounded-2xl border border-slate-200 bg-white/90 p-1.5 shadow-xl shadow-indigo-900/5 backdrop-blur focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-100">
              <Search className="ms-2.5 h-5 w-5 shrink-0 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && goStore()} placeholder={t("searchPh")} className="w-full bg-transparent py-2.5 text-[16px] outline-none placeholder:text-slate-400" />
              <button onClick={() => goStore()} className="shrink-0 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/30 transition hover:brightness-110 active:scale-[.98]">{t("search")}</button>
            </div>

            {/* Currency converter strip */}
            <div className="mt-4 w-full rounded-2xl border border-white/70 lg:max-w-xl bg-white/70 p-3 shadow-sm backdrop-blur">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="flex items-center gap-1.5 font-semibold text-slate-700"><Coins className="h-4 w-4 text-indigo-500" />{t("currency")}</span>
                <span dir="ltr" className="font-semibold tabular-nums text-slate-900">1 USD = {fmtMoney(rates[cur], cur, T.locale)}</span>
                {sample && cur !== "USD" && <span dir="ltr" className="text-xs text-slate-500 tabular-nums">· {sample.brand} {ctx.usd(sample.price)} ≈ {ctx.conv(sample.price)}</span>}
              </div>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {CURRENCIES.map((c) => (
                  <button key={c.code} onClick={() => setCur(c.code)} aria-pressed={cur === c.code}
                    className={cx("flex min-w-0 items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-2.5", cur === c.code ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-indigo-200")}>
                    <Flag c={c.flag} className="h-3 w-[18px]" />{c.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4 lg:max-w-xl lg:grid-cols-2">
              {[[BadgeCheck, t("tr1")], [Zap, t("tr2")], [Lock, t("tr3")], [Headphones, t("tr4")]].map(([I, x]) => (
                <span key={x} className="flex min-h-[40px] items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/80 px-3 py-2 text-xs font-semibold text-emerald-700 sm:text-[13px]"><I className="h-4 w-4 shrink-0" />{x}</span>
              ))}
            </div>
          </div>

          {/* Hero visual: corporate bulk offer + delivery preview, side by side */}
          <div className="grid w-full min-w-0 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <CorporateCard onQuote={() => setQuoteOpen(true)} />
          <div className="relative min-w-0">
            <div className="sv-float h-full rounded-3xl border border-white/70 bg-white/70 p-5 shadow-2xl shadow-indigo-900/10 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-lg shadow-emerald-500/30"><ShieldCheck className="h-6 w-6" /></span>
                <div><div className="text-sm font-semibold text-slate-900">{t("hcTitle")}</div><div className="text-xs text-slate-500"><bdi key={demo.id} className="sv-fade inline-block tabular-nums">{demo.id}</bdi> · {t("hcAgo")}</div></div>
                <span className="ms-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">{t("paid")}</span>
              </div>
              <div dir="ltr" className="relative mt-4 overflow-hidden rounded-2xl bg-slate-900 p-4 font-mono text-[13px] tracking-wider text-indigo-200">
                <div className="mb-1 flex items-center gap-1.5 font-sans text-[11px] font-medium tracking-normal text-slate-400"><KeyRound className="h-3 w-3" /> {t("actKey")}<RefreshCw className="ms-auto h-3 w-3 text-slate-500" /></div>
                <span key={demo.key} className="sv-pop inline-block">XXXX-XXXX-<span className="text-white">{demo.key.slice(0, 4)}</span>-<span className="text-white">{demo.key.slice(4)}</span></span>
                <span key={"bar" + demo.id} className="sv-bar absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-indigo-400 to-emerald-400" />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700"><Mail className="h-4 w-4 shrink-0" />{t("sentEmail")}</div>
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"><MessageCircle className="h-4 w-4 shrink-0" />{t("sentWa")}</div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {LANGS.slice(0, 9).map((l, i) => <Flag key={l.code + i} c={l.flag} className="h-3.5 w-5" />)}
                <span className="ms-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">{LANGS.length}<Globe className="h-3 w-3" /> · {CURRENCIES.length}<Coins className="h-3 w-3" /></span>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">{t("illus")}</p>
            </div>
            <div className="absolute -bottom-5 end-4 hidden items-center gap-2 rounded-2xl border border-white/70 bg-white/80 px-3.5 py-2.5 shadow-xl backdrop-blur sm:flex">
              <div className="flex">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />)}</div>
              <span className="text-xs font-semibold text-slate-700">{t("topRated")}</span>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* ------------------------ STOREFRONT ------------------------ */}
      <section id="store" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-20 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t("choose")}</h2>
            <p className="mt-1 text-sm text-slate-500">{t("countOf", { n: visible.length, t: products.length })}{query && <> {t("matching", { q: query })}</>}</p>
          </div>
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
            {["All", "1 PC", "Multi-Device", "Total Security"].map((c) => (
              <button key={c} onClick={() => setFilter(c)} className={cx("whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition", filter === c ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25" : "text-slate-600 hover:bg-slate-100")}>{fl(c)}</button>
            ))}
          </div>
        </div>

        {liveState === "loading" ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : liveState === "error" ? (
          <div className="mt-10 rounded-3xl border border-rose-200 bg-rose-50 p-10 text-center text-sm font-medium text-rose-700">Could not load products. Please refresh the page.</div>
        ) : visible.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Search className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">{t("noMatch")}</p>
            <button onClick={() => { setQuery(""); setFilter("All"); }} className="mt-3 text-sm font-semibold text-indigo-600 hover:underline">{t("clear")}</button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => <ProductCard key={p.id} p={p} onBuy={() => setBuying(p)} />)}
          </div>
        )}
      </section>

      {/* ------------------------- FOOTER ------------------------- */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-3 sm:px-6">
          {[[Zap, t("f1t"), t("f1d")], [RefreshCw, t("f2t"), t("f2d")], [ShieldCheck, t("f3t"), t("f3d")]].map(([I, a, b]) => (
            <div key={a} className="flex gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><I className="h-5 w-5" /></span>
              <div><div className="font-semibold text-slate-900">{a}</div><div className="text-sm text-slate-500">{b}</div></div>
            </div>
          ))}
        </div>
        <div className="border-t border-slate-100 px-4 py-5 text-center text-xs text-slate-400">© {new Date().getFullYear()} ShieldVault Store · {LIVE ? t("securedBy") : t("foot")} · {t("approxNote")}</div>
      </footer>

      {/* ------------------------- MODALS ------------------------- */}
      {buying && <Checkout product={buying} onClose={() => setBuying(null)} onPlaced={placeOrder} toast={toast} />}
      {quoteOpen && <QuoteModal products={products} onClose={() => setQuoteOpen(false)} onSubmit={submitQuote} />}
      <Toasts items={toasts} />
    </div>
    </LangCtx.Provider>
  );
}

/* --------------------------- PRODUCT CARD --------------------------- */
function ProductCard({ p, onBuy, preview }) {
  const { t, dev, val, cat, usd } = useT();
  const off = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/5 transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-900/10">
      <div className="relative h-44 overflow-hidden">
        <div className="h-full transition duration-500 group-hover:scale-[1.04]"><Banner p={p} /></div>
        <span className="absolute start-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm backdrop-blur">{p.brand}</span>
        {off > 0 && <span className="absolute end-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">{t("off", { n: off })}</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-bold leading-snug tracking-tight text-slate-900">{p.name}</h3>
          {p.rating && <span className="mt-0.5 flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{p.rating}</span>}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700"><Clock className="h-3 w-3" />{val(p.validity)}</span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700"><Monitor className="h-3 w-3" />{dev(p.devices)}</span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">{cat(p.category)}</span>
        </div>
        <ul className="mt-4 space-y-1.5">
          {(p.features || []).slice(0, 5).map((f) => (
            <li key={f} className="flex items-center gap-2 text-sm text-slate-600"><span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-100"><Check className="h-2.5 w-2.5 text-emerald-600" strokeWidth={3} /></span>{f}</li>
          ))}
        </ul>
        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              {p.mrp > p.price && <div dir="ltr" className="text-start text-sm text-slate-400 line-through tabular-nums">{usd(p.mrp)}</div>}
              <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900"><bdi className="tabular-nums">{usd(p.price)}</bdi><span className="ms-1 text-xs font-medium text-slate-400">{t("plusTax")}</span></div>
            </div>
            {p.inStock
              ? <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />{t("inStock")}</span>
              : <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" />{t("outStock")}</span>}
          </div>
          {!preview && <ConvertChip amount={p.price} className="mt-2" />}
          <button disabled={!p.inStock} onClick={onBuy}
            className={cx("mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[15px] font-semibold transition active:scale-[.98]",
              p.inStock ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30 hover:brightness-110" : "cursor-not-allowed bg-slate-100 text-slate-400")}>
            {p.inStock ? <><Zap className="h-4 w-4" />{t("buyNow")}</> : t("unavailable")}
          </button>
        </div>
      </div>
    </article>
  );
}

/* ----------------------------- CHECKOUT ----------------------------- */
const EMPTY_CUST = { name: "", email: "", mobile: "", country: "US", street: "", city: "", region: "", postal: "" };
function validateCust(c) {
  const C = COUNTRIES[c.country] || COUNTRIES.US;
  const e = {};
  if (c.name.trim().length < 3) e.name = ["eName"];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) e.email = ["eEmail"];
  if (!C.phone.test(normPhone(c.mobile))) e.mobile = ["eMobile", { ex: C.phEx }];
  if (c.street.trim().length < 5) e.street = ["eStreet"];
  if (c.city.trim().length < 2) e.city = ["eCity"];
  if (C.region && !C.region.optional && !c.region.trim()) e.region = ["eRequired"];
  if (C.postal && !C.postal.re.test(c.postal.trim())) e.postal = ["ePostal", { ex: C.postal.ex }];
  return e;
}

function Stepper({ step }) {
  const { t } = useT();
  const steps = [t("stDetails"), t("stPayment"), t("stDone")];
  return (
    <div className="flex items-center gap-2">
      {steps.map((s, i) => (
        <React.Fragment key={s}>
          <div className="flex items-center gap-1.5">
            <span className={cx("grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold transition", i < step ? "bg-emerald-500 text-white" : i === step ? "bg-indigo-600 text-white ring-4 ring-indigo-100" : "bg-slate-100 text-slate-400")}>
              {i < step ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cx("hidden text-xs font-semibold sm:inline", i === step ? "text-slate-900" : "text-slate-400")}>{s}</span>
          </div>
          {i < 2 && <span className={cx("h-px w-6 sm:w-10", i < step ? "bg-emerald-400" : "bg-slate-200")} />}
        </React.Fragment>
      ))}
    </div>
  );
}

function Checkout({ product, onClose, onPlaced, toast }) {
  const { t, dev, val, lang, locale, usd, conv, cur, rates, taxes, corp } = useT();
  const [step, setStep] = useState(0);
  const [qty, setQty] = useState(1);
  const [cust, setCust] = useState(() => ({ ...EMPTY_CUST, country: LANG_COUNTRY[lang] || "US" }));
  const [touched, setTouched] = useState({});
  const [order, setOrder] = useState(null);
  const C = COUNTRIES[cust.country] || COUNTRIES.US;
  const taxRate = taxes[cust.country] ?? 0;
  const [isCorp, setIsCorp] = useState(false);
  const [company, setCompany] = useState("");
  const [taxId, setTaxId] = useState("");
  const eligible = isCorp && qty >= corp.minQty;
  const amt = calc(product.price, qty, taxRate, eligible ? corp.discount : 0);
  const errors = { ...validateCust(cust), ...(isCorp && company.trim().length < 2 ? { company: ["eRequired"] } : {}) };
  const valid = Object.keys(errors).length === 0;
  const countryOpts = useMemo(() => Object.keys(COUNTRIES).map((k) => [k, regionName(k, locale)]).sort((a, b) => a[1].localeCompare(b[1], locale)), [locale]);

  const set = (k) => (e) => {
    let v = e.target.value;
    if (k === "country") { setCust((c) => ({ ...c, country: v, region: "", postal: "" })); setTouched((x) => ({ ...x, region: false, postal: false, mobile: false })); return; }
    if (k === "mobile") v = v.replace(/[^\d]/g, "").slice(0, 12);
    if (k === "postal") v = v.toUpperCase().replace(/[^A-Z0-9 -]/g, "").slice(0, 10);
    setCust((c) => ({ ...c, [k]: v }));
  };
  const blur = (k) => () => setTouched((x) => ({ ...x, [k]: true }));
  const err = (k) => touched[k] && errors[k] && t(errors[k][0], errors[k][1]);
  const proceed = () => {
    if (!valid) { setTouched(Object.fromEntries([...Object.keys(EMPTY_CUST), "company"].map((k) => [k, true]))); return; }
    setStep(1);
  };

  const streetF = (
    <div key="street" className="sm:col-span-2"><Field label={t("fAddress")} icon={MapPin} error={err("street")}>
      <input className={inputCls(err("street"))} value={cust.street} onChange={set("street")} onBlur={blur("street")} placeholder={t("phStreet")} autoComplete="street-address" />
    </Field></div>
  );
  const cityF = (
    <Field key="city" label={t("fCity")} error={err("city")}>
      <input className={inputCls(err("city"))} value={cust.city} onChange={set("city")} onBlur={blur("city")} autoComplete="address-level2" />
    </Field>
  );
  const regionF = C.region && (
    <Field key="region" label={<>{t(C.region.label)}{C.region.optional && <span className="font-normal text-slate-400"> ({t("optional")})</span>}</>} required={!C.region.optional} error={err("region")}>
      {C.region.list ? (
        <select className={inputCls(err("region"))} value={cust.region} onChange={set("region")} onBlur={blur("region")} autoComplete="address-level1">
          <option value="">{t(C.region.label)} …</option>{C.region.list.map((s) => <option key={s}>{s}</option>)}
        </select>
      ) : (
        <input className={inputCls(err("region"))} value={cust.region} onChange={set("region")} onBlur={blur("region")} placeholder={C.region.ex} autoComplete="address-level1" />
      )}
    </Field>
  );
  const postalF = C.postal && (
    <Field key="postal" label={t(C.postal.label)} error={err("postal")}>
      <input dir="ltr" inputMode={/[A-Z]/i.test(C.postal.ex) ? "text" : "numeric"} className={inputCls(err("postal"))} value={cust.postal} onChange={set("postal")} onBlur={blur("postal")} placeholder={C.postal.ex} autoComplete="postal-code" />
    </Field>
  );
  const addressFields = (C.postalFirst ? [postalF, regionF, cityF, streetF] : [streetF, cityF, regionF, postalF]).filter(Boolean);

  return (
    <Modal open onClose={step === 1 ? null : onClose}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-white/90 px-5 py-4 backdrop-blur">
        <Stepper step={step} />
        <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><X className="h-5 w-5" /></button>
      </div>

      {step === 0 && (
        <div className="p-5 sm:p-6">
          {/* Product summary + quantity */}
          <div className="flex gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl"><Banner p={product} compact /></div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">{product.brand}</div>
              <div className="truncate font-semibold text-slate-900">{product.name}</div>
              <div className="text-xs text-slate-500">{val(product.validity)} · {dev(product.devices)} · {t("each", { p: usd(product.price) })}</div>
              <div className="mt-2 flex items-center gap-3">
                <span className="text-xs font-medium text-slate-500">{t("qty")}</span>
                <div className="flex items-center rounded-xl border border-slate-200 bg-white">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} className="grid h-8 w-8 place-items-center text-slate-600 transition hover:text-indigo-600 disabled:opacity-30" aria-label="Decrease"><Minus className="h-4 w-4" /></button>
                  <input type="number" min="1" max="500" inputMode="numeric" value={qty} aria-label={t("qty")} onChange={(e) => setQty(Math.max(1, Math.min(500, Math.round(+e.target.value) || 1)))}
                    className="w-12 bg-transparent text-center text-sm font-bold text-slate-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                  <button onClick={() => setQty((q) => Math.min(500, q + 1))} className="grid h-8 w-8 place-items-center text-slate-600 transition hover:text-indigo-600" aria-label="Increase"><Plus className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-3 space-y-1.5 rounded-2xl border border-slate-200 p-4 text-sm">
            <div className="flex justify-between gap-3 text-slate-600"><span>{t("subtotal")} ({qty} × <bdi>{usd(product.price)}</bdi>)</span><bdi className="tabular-nums">{usd(amt.subtotal)}</bdi></div>
            {amt.discount > 0 && (
              <div className="flex justify-between gap-3 font-semibold text-emerald-600"><span className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />{t("coDiscount", { n: corp.discount })}</span><bdi className="tabular-nums">−{usd(amt.discount)}</bdi></div>
            )}
            <div className="flex justify-between gap-3 text-slate-600">
              <span className="flex items-center gap-1.5">{t("tax", { r: taxRate })} · <Flag c={COUNTRY_FLAG[cust.country]} className="h-3 w-[18px]" />{regionName(cust.country, locale)}</span>
              <bdi className="tabular-nums">{usd(amt.tax)}</bdi>
            </div>
            <div className="flex justify-between gap-3 border-t border-dashed border-slate-200 pt-2 text-base font-bold text-slate-900"><span>{t("finalPay")}</span><bdi className="tabular-nums text-indigo-700">{usd(amt.total)}</bdi></div>
            {cur !== "USD" && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50/70 px-3 py-2 text-xs text-indigo-700">
                <span className="flex items-center gap-1.5"><RefreshCw className="h-3 w-3" />{t("approxNote")}</span>
                <span className="flex items-center gap-1.5 font-bold"><Flag c={CUR_FLAG[cur]} className="h-3 w-[18px]" /><bdi className="tabular-nums">≈ {conv(amt.total)}</bdi></span>
              </div>
            )}
          </div>

          {/* Corporate / office order */}
          <div className={cx("mt-3 rounded-2xl border p-4 transition", isCorp ? "border-indigo-200 bg-indigo-50/50" : "border-slate-200")}>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={isCorp} onChange={(e) => setIsCorp(e.target.checked)} className="h-5 w-5 shrink-0 accent-indigo-600" />
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-600"><Building2 className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{t("coToggle")}</span><span className="block text-xs text-slate-500">{t("coToggleSub", { n: corp.discount, q: corp.minQty })}</span></span>
              <span className="shrink-0 rounded-lg bg-amber-300 px-2 py-0.5 text-xs font-extrabold text-slate-900">{t("corpOff", { n: corp.discount })}</span>
            </label>
            {isCorp && (
              <div className="mt-3 space-y-3">
                {!eligible && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    <span>{t("coUnlock", { k: corp.minQty - qty, n: corp.discount })}</span>
                    <button type="button" onClick={() => setQty(corp.minQty)} className="shrink-0 rounded-lg bg-amber-200 px-2.5 py-1 font-bold transition hover:bg-amber-300">× {corp.minQty}</button>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("fCompany")} icon={Building2} error={err("company")}><input className={inputCls(err("company"))} value={company} onChange={(e) => setCompany(e.target.value)} onBlur={blur("company")} autoComplete="organization" /></Field>
                  <Field label={t("fTaxId")} required={false}><input dir="ltr" className={inputCls(false)} value={taxId} onChange={(e) => setTaxId(e.target.value.toUpperCase().slice(0, 20))} /></Field>
                </div>
              </div>
            )}
          </div>

          {/* Customer form */}
          <h3 className="mt-6 font-display text-lg font-bold text-slate-900">{t("custDetails")}</h3>
          <p className="text-xs text-slate-500">{t("custSub")}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label={t("fName")} icon={User} error={err("name")}><input className={inputCls(err("name"))} value={cust.name} onChange={set("name")} onBlur={blur("name")} placeholder={t("phName")} autoComplete="name" /></Field></div>
            <Field label={t("fEmail")} icon={Mail} error={err("email")}><input dir="ltr" type="email" className={inputCls(err("email"))} value={cust.email} onChange={set("email")} onBlur={blur("email")} placeholder="you@example.com" autoComplete="email" /></Field>
            <Field label={t("fCountry")} icon={Globe}>
              <div className="relative">
                <Flag c={COUNTRY_FLAG[cust.country]} className="pointer-events-none absolute start-3 top-1/2 h-4 w-6 -translate-y-1/2" />
                <select className={cx(inputCls(false), "ps-11")} value={cust.country} onChange={set("country")} autoComplete="country">
                  {countryOpts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </div>
            </Field>
            <div className="sm:col-span-2"><Field label={t("fMobile")} icon={Phone} error={err("mobile")}>
              <div className="flex" dir="ltr"><span className="flex items-center gap-1.5 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-500"><Flag c={COUNTRY_FLAG[cust.country]} className="h-3 w-[18px]" />{C.dial}</span>
                <input inputMode="tel" className={cx(inputCls(err("mobile")), "rounded-l-none")} value={cust.mobile} onChange={set("mobile")} onBlur={blur("mobile")} placeholder={C.phEx} autoComplete="tel-national" /></div>
            </Field></div>
            {addressFields}
          </div>

          <button onClick={proceed} className={cx("mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold transition active:scale-[.99]",
            valid ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30 hover:brightness-110" : "bg-slate-200 text-slate-500")}>
            <Lock className="h-4 w-4" />{t("proceed")} · <bdi>{usd(amt.total)}</bdi><ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </button>
          {!valid && Object.keys(touched).some((k) => touched[k]) && <p className="mt-2 text-center text-xs text-rose-600">{t("fixFields")}</p>}
        </div>
      )}

      {step === 1 && (
        <PaymentGateway product={product} qty={qty} amt={amt} cust={cust} onBack={() => setStep(0)}
          corporate={isCorp ? { company: company.trim(), taxId: taxId.trim() } : null}
          onPaid={(method, methodDetail, liveOrder, chargeCur) => {
            if (liveOrder) { onPlaced(liveOrder); setOrder(liveOrder); setStep(2); toast(t("tOrder")); return; }
            const rate = rates[chargeCur] || 1, ch = chargeCur === "USD" ? amt : toCharge(amt, rate);
            const o = {
              id: newOrderId(), createdAt: new Date().toISOString(),
              customer: { ...cust, name: cust.name.trim(), email: cust.email.trim(), street: cust.street.trim(), city: cust.city.trim(), region: cust.region.trim(), postal: cust.postal.trim(), mobile: normPhone(cust.mobile), dial: C.dial },
              productId: product.id, productName: product.name, brand: product.brand, validity: product.validity, devices: product.devices,
              unitPrice: chargeCur === "USD" ? product.price : r2(product.price * rate), qty, ...ch, taxRate, discountRate: eligible ? corp.discount : 0,
              corporate: isCorp ? { company: company.trim(), taxId: taxId.trim() } : null, currency: chargeCur, usdTotal: amt.total, displayCurrency: cur, displayRate: (rates[cur] || 1) / rate,
              method, methodDetail, status: "Paid", paymentId: "pay_demo_" + uid(),
            };
            onPlaced(o); setOrder(o); setStep(2); toast(t("tOrder"));
          }} />
      )}

      {step === 2 && order && <Confirmation order={order} onClose={onClose} toast={toast} />}
    </Modal>
  );
}

/* -------------------------- PAYMENT GATEWAY (international) -------------------------
 * India  → INR · UPI, RuPay / cards, net banking
 * Others → customer's currency if enabled (USD / EUR / GBP / AED / CNY), else USD
 *          · international cards with 3-D Secure, PayPal, Apple Pay / Google Pay
 * LIVE   → Razorpay Checkout opens with the server-created order (see /api).
 * DEMO   → simulated flow; nothing is charged and no card data is stored.
 * ------------------------------------------------------------------------------------ */
function PaymentGateway({ product, qty, amt, cust, corporate, onBack, onPaid }) {
  const { t, usd, conv, cur, rates, locale, pay } = useT();
  const india = cust.country === "IN";
  const chargeCur = chargeCurrencyFor(cust.country, cur, pay.chargeCurrencies);
  const ch = chargeCur === "USD" ? amt : toCharge(amt, rates[chargeCur] || 1);
  const money = (n) => fmtMoney(n, chargeCur, locale);
  const methods = india
    ? [["upi", t("upi"), Smartphone], ["card", t("card"), CreditCard], ["netbanking", t("netbanking"), Building2]]
    : [["card", t("card"), CreditCard], ["paypal", "PayPal", Wallet], ["wallet", t("tabWallet"), Smartphone]];
  const [tab, setTab] = useState(methods[0][0]);
  const [upiApp, setUpiApp] = useState("Google Pay");
  const [upiId, setUpiId] = useState("");
  const [card, setCard] = useState({ number: "", exp: "", cvv: "", name: cust.name });
  const [bank, setBank] = useState("");
  const [proc, setProc] = useState(0);
  const [error, setError] = useState("");
  const [liveState, setLiveState] = useState("idle"); // idle | creating | open | verifying

  const cardDigits = card.number.replace(/\s/g, "");
  const cardBrand = /^4/.test(cardDigits) ? "VISA" : /^5[1-5]|^2[2-7]/.test(cardDigits) ? "Mastercard" : /^3[47]/.test(cardDigits) ? "AMEX" : /^6/.test(cardDigits) ? (india ? "RuPay" : "Discover") : /^35/.test(cardDigits) ? "JCB" : "";
  const isAmex = cardBrand === "AMEX";
  const expOk = (() => { const m = card.exp.match(/^(\d{2})\/(\d{2})$/); if (!m) return false; const mm = +m[1], yy = 2000 + +m[2]; const now = new Date(); return mm >= 1 && mm <= 12 && (yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1)); })();
  const luhn = (d) => { let s = 0; for (let i = 0; i < d.length; i++) { let n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } return d.length >= 13 && s % 10 === 0; };

  const check = () => {
    if (tab === "upi" && upiId && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) return t("errUpi");
    if (tab === "card") {
      if (!luhn(cardDigits)) return t("errCard");
      if (!expOk) return t("errExp");
      if (!(isAmex ? /^\d{4}$/ : /^\d{3}$/).test(card.cvv)) return t("errCvv");
      if (card.name.trim().length < 3) return t("errCardName");
    }
    if (tab === "netbanking" && !bank) return t("errBank");
    return "";
  };

  /* LIVE: server creates the order, Razorpay Checkout collects the payment */
  const payLive = async () => {
    setError(""); setLiveState("creating");
    try {
      const o = await api("/api/create-order", {
        productId: product.id, qty, corporate, displayCurrency: cur,
        customer: { ...cust, mobile: normPhone(cust.mobile) },
      });
      const Razorpay = await loadRazorpay();
      setLiveState("open");
      const rz = new Razorpay({
        key: o.keyId, order_id: o.razorpayOrderId, amount: o.amount, currency: o.currency,
        name: "ShieldVault Store", description: `${product.name} × ${qty}`,
        prefill: { name: cust.name, email: cust.email, contact: COUNTRIES[cust.country].dial + normPhone(cust.mobile) },
        notes: { order_id: o.orderId }, theme: { color: "#4f46e5" },
        handler: async (resp) => {
          setLiveState("verifying");
          try { const v = await api("/api/verify-payment", resp); onPaid(null, null, v.order); }
          catch (e) { setError(e.message); setLiveState("idle"); }
        },
        modal: { ondismiss: () => setLiveState((s) => (s === "open" ? "idle" : s)) },
      });
      rz.on("payment.failed", (r) => { setError((r && r.error && r.error.description) || "Payment failed"); setLiveState("idle"); });
      rz.open();
    } catch (e) { setError(e.message); setLiveState("idle"); }
  };

  /* DEMO: simulated authorisation */
  const payDemo = () => {
    const e = check(); setError(e); if (e) return;
    setProc(1);
    setTimeout(() => setProc(2), 900);
    setTimeout(() => setProc(3), 1900);
    setTimeout(() => {
      const detail = tab === "upi" ? `${upiApp}${upiId ? " · " + upiId : ""}` : tab === "card" ? `${cardBrand || "Card"} •••• ${cardDigits.slice(-4)}` : tab === "netbanking" ? bank : tab === "paypal" ? "PayPal" : "Apple Pay / Google Pay";
      const method = { upi: "UPI", card: "Credit/Debit Card", netbanking: "Net Banking", paypal: "PayPal", wallet: "Wallet" }[tab];
      onPaid(method, detail, null, chargeCur);
    }, 2800);
  };

  const fmtCard = (v) => { const d = v.replace(/\D/g, "").slice(0, 19); return /^3[47]/.test(d) ? d.slice(0, 15).replace(/^(\d{4})(\d{0,6})(\d{0,5}).*/, (m, a, b, c) => [a, b, c].filter(Boolean).join(" ")) : d.replace(/(\d{4})(?=\d)/g, "$1 "); };
  const fmtExp = (v) => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; };

  if (proc || liveState === "verifying") {
    const stages = [t("ps1"), tab === "card" && !india ? t("ps3ds") : t("ps2"), t("ps3")];
    const at = liveState === "verifying" ? 3 : proc;
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <div className="relative grid h-24 w-24 place-items-center">
          <div className="absolute inset-0 animate-ping rounded-full bg-indigo-200/60" />
          <div className="relative grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-xl shadow-indigo-500/40"><Loader2 className="h-9 w-9 animate-spin" /></div>
        </div>
        <div className="mt-6 font-display text-xl font-bold text-slate-900">{t("processing", { a: money(ch.total) })}</div>
        <div className="mt-4 w-full max-w-xs space-y-2 text-start">
          {stages.map((s, i) => (
            <div key={s} className={cx("flex items-center gap-2 text-sm transition", i + 1 < at ? "text-emerald-600" : i + 1 === at ? "font-semibold text-slate-900" : "text-slate-300")}>
              {i + 1 < at ? <CheckCircle2 className="h-4 w-4" /> : i + 1 === at ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="h-4 w-4 rounded-full border-2 border-slate-200" />}{s}
            </div>
          ))}
        </div>
        <p className="mt-6 text-xs text-slate-400">{t("dontClose")}</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header: amount in the charge currency */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 px-5 py-5 text-white sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <button onClick={onBack} className="flex items-center gap-1 text-sm text-indigo-200 transition hover:text-white"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{t("back")}</button>
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-100">
            <Lock className="h-3 w-3" />{t("secureCheckout")}{!LIVE && <> · {t("demoMode")}</>}
          </span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-indigo-200"><Flag c={COUNTRY_FLAG[cust.country]} className="h-3 w-[18px]" />{t("paying")}</div>
            <div className="truncate text-sm font-medium">{product.name} × {qty}</div>
            <div className="truncate text-xs text-indigo-300"><bdi>{cust.email}</bdi> · <bdi>{COUNTRIES[cust.country].dial} {normPhone(cust.mobile)}</bdi></div>
          </div>
          <div className="shrink-0 text-end">
            <div className="text-xs text-indigo-200">{t("totalIncl")}</div>
            <div className="font-display text-3xl font-extrabold tracking-tight"><bdi>{money(ch.total)}</bdi></div>
            {chargeCur !== "USD" && <div className="text-xs font-semibold text-indigo-200"><bdi>= {usd(amt.total)}</bdi></div>}
            {cur !== chargeCur && cur !== "USD" && <div className="text-xs text-indigo-300"><bdi>≈ {conv(amt.total)}</bdi></div>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-white/5 px-3 py-2 text-[11px] text-indigo-100 ring-1 ring-white/10">
          <Globe className="h-3.5 w-3.5 shrink-0" />{t("chargedIn", { a: money(ch.total), c: chargeCur })}
        </div>
      </div>

      {LIVE ? (
        /* LIVE: Razorpay shows the methods itself */
        <div className="p-5 sm:p-6">
          <div className="text-xs font-semibold text-slate-500">{t("weAccept")}</div>
          <MethodBadges india={india} className="mt-2" />
          {!india && <p className="mt-3 text-xs text-slate-500">{t("upiIndia")}</p>}
          {error && <div className="mt-4 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}
          <button onClick={payLive} disabled={liveState !== "idle"} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 active:scale-[.99] disabled:opacity-70">
            {liveState === "idle" ? <Lock className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />}{t("payNow", { a: money(ch.total) })}
          </button>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />{t("securedBy")}</div>
        </div>
      ) : (
        <div className="grid gap-0 sm:grid-cols-[180px_1fr]">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50 p-2 sm:flex-col sm:border-b-0 sm:border-e">
            {methods.map(([k, l, I]) => (
              <button key={k} onClick={() => { setTab(k); setError(""); }} className={cx("flex flex-1 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition sm:flex-none", tab === k ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800")}>
                <I className="h-4 w-4 shrink-0" />{l}
              </button>
            ))}
            {!india && <p className="hidden px-2 pt-2 text-[11px] leading-snug text-slate-400 sm:block">{t("upiIndia")}</p>}
          </div>

          <div className="min-w-0 p-5 sm:p-6">
            {tab === "upi" && (
              <div className="sv-fade">
                <div className="text-sm font-semibold text-slate-900">{t("payUpi")}</div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[["Google Pay", "GPay", "from-sky-500 to-emerald-500"], ["PhonePe", "PhonePe", "from-violet-600 to-purple-700"], ["Paytm", "Paytm", "from-sky-400 to-blue-600"]].map(([k, l, g]) => (
                    <button key={k} onClick={() => setUpiApp(k)} className={cx("flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition", upiApp === k ? "border-indigo-400 bg-indigo-50/60 text-indigo-700 ring-4 ring-indigo-100" : "border-slate-200 text-slate-600 hover:border-slate-300")}>
                      <span className={cx("grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br text-[13px] font-black text-white", g)}>{l[0]}</span>{l}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:flex-row">
                  <div className="relative"><FakeQR seed={ch.total + product.id} /><span className="absolute inset-0 m-auto grid h-9 w-9 place-items-center rounded-lg bg-white shadow"><Shield className="h-5 w-5 text-indigo-600" /></span></div>
                  <div className="text-center sm:text-start">
                    <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-900 sm:justify-start"><QrCode className="h-4 w-4" />{t("scanWith", { app: upiApp })}</div>
                    <div className="mt-1 text-xs text-slate-500">{t("scanDesc", { a: money(ch.total) })}</div>
                    <div className="mt-2 text-[11px] text-amber-600">{t("sampleQr")}</div>
                  </div>
                </div>
                <div className="my-4 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />{t("orUpi")}<span className="h-px flex-1 bg-slate-200" /></div>
                <input dir="ltr" className={inputCls(false)} value={upiId} onChange={(e) => setUpiId(e.target.value.trim())} placeholder="yourname@okaxis" />
              </div>
            )}

            {tab === "card" && (
              <div className="sv-fade space-y-3">
                <MethodBadges india={india} />
                <div dir="ltr" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-4 text-white shadow-lg shadow-indigo-500/30">
                  <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
                  <div className="flex justify-between text-xs font-semibold"><span>{t("debitCredit")}</span><span>{cardBrand}</span></div>
                  <div className="mt-5 font-mono text-lg tracking-widest">{card.number || "•••• •••• •••• ••••"}</div>
                  <div className="mt-3 flex justify-between text-xs uppercase"><span className="truncate">{card.name || t("nameOnCard")}</span><span>{card.exp || "MM/YY"}</span></div>
                </div>
                <input dir="ltr" inputMode="numeric" className={inputCls(false)} value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} placeholder={t("cardNo")} autoComplete="off" />
                <div className="grid grid-cols-2 gap-3">
                  <input dir="ltr" inputMode="numeric" className={inputCls(false)} value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} placeholder="MM/YY" autoComplete="off" />
                  <input dir="ltr" inputMode="numeric" type="password" className={inputCls(false)} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder={isAmex ? "CID (4)" : "CVV / CVC"} autoComplete="off" />
                </div>
                <input className={inputCls(false)} value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} placeholder={t("nameOnCard")} autoComplete="off" />
                {!india && <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />{t("ps3ds").replace("…", "")}</p>}
                <p className="text-[11px] text-slate-400">{t("cardHint")}</p>
              </div>
            )}

            {tab === "netbanking" && (
              <div className="sv-fade">
                <div className="text-sm font-semibold text-slate-900">{t("popBanks")}</div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {BANKS.slice(0, 6).map((b) => (
                    <button key={b} onClick={() => setBank(b)} className={cx("flex items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition", bank === b ? "border-indigo-400 bg-indigo-50/60 text-indigo-700 ring-4 ring-indigo-100" : "border-slate-200 text-slate-600 hover:border-slate-300")}>
                      <Building2 className="h-4 w-4 shrink-0" /><span className="truncate">{b}</span>
                    </button>
                  ))}
                </div>
                <select className={cx(inputCls(false), "mt-3")} value={bank} onChange={(e) => setBank(e.target.value)}>
                  <option value="">{t("allBanks")}</option>{BANKS.map((b) => <option key={b}>{b}</option>)}
                </select>
              </div>
            )}

            {tab === "paypal" && (
              <div className="sv-fade space-y-3">
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-600"><Wallet className="h-5 w-5" /></span>
                  <div><div className="text-sm font-semibold text-slate-900">PayPal</div><p className="text-xs text-slate-500">{t("paypalNote")}</p></div>
                </div>
              </div>
            )}

            {tab === "wallet" && (
              <div className="sv-fade space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700"><Smartphone className="h-4 w-4" />Apple Pay</div>
                  <div className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700"><Smartphone className="h-4 w-4" />Google Pay</div>
                </div>
                <p className="text-xs text-slate-500">{t("walletNote")}</p>
              </div>
            )}

            {error && <div className="mt-4 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

            <button onClick={payDemo} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 active:scale-[.99]">
              <Lock className="h-4 w-4" />{tab === "paypal" ? t("payPaypalBtn") : t("payNow", { a: money(ch.total) })}
            </button>
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />{t("securedBy")}</div>
            <div className="mt-1 text-center text-[11px] text-slate-400">{t("simulated")}</div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------- CONFIRMATION ---------------------------- */
function receiptHTML(o) {
  const c = o.customer;
  const code = o.currency || "INR";
  const m = (n) => fmtMoney(n, code, "en-US");
  const taxAmt = o.tax ?? o.gst ?? 0;
  const taxRate = o.taxRate ?? 18;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Receipt ${esc(o.id)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#0f172a;max-width:640px;margin:32px auto;padding:0 16px}h1{font-size:22px;margin:0}
.muted{color:#64748b}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left}
.r{text-align:right}.tot td{font-weight:700;font-size:16px;border-top:2px solid #0f172a}.badge{display:inline-block;background:#ecfdf5;color:#047857;padding:2px 10px;border-radius:99px;font-weight:600;font-size:12px}</style></head>
<body><h1>ShieldVault Store — Tax Receipt</h1><p class="muted">Order ${esc(o.id)} · ${esc(fmtDate(o.createdAt, "en-GB"))} · <span class="badge">${esc(o.status)}</span></p>
<p><b>Billed to:</b> ${o.corporate ? `${esc(o.corporate.company)}${o.corporate.taxId ? " (Tax ID " + esc(o.corporate.taxId) + ")" : ""}<br>Attn: ` : ""}${esc(c.name)}<br>${esc(c.email)} · ${esc(c.dial || "+91")} ${esc(c.mobile)}<br>${esc(formatAddress(c, "en"))}</p>
<table><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>
<tr><td>${esc(o.productName)}<br><span class="muted">${esc(o.validity)} · ${esc(deviceLabel(o.devices))}</span></td><td class="r">${o.qty}</td><td class="r">${m(o.unitPrice)}</td><td class="r">${m(o.subtotal)}</td></tr>
${o.discount > 0 ? `<tr><td colspan="3" class="r">Corporate discount (${esc(o.discountRate)}%)</td><td class="r">−${m(o.discount)}</td></tr>` : ""}<tr><td colspan="3" class="r">Tax (${esc(taxRate)}% · ${esc(regionName(c.country || "IN", "en"))})</td><td class="r">${m(taxAmt)}</td></tr><tr class="tot"><td colspan="3" class="r">Total paid (${esc(code)})</td><td class="r">${m(o.total)}</td></tr></table>
${o.displayCurrency && o.displayCurrency !== code ? `<p class="muted">Approx. ${esc(fmtMoney(o.total * o.displayRate, o.displayCurrency, "en-US"))} at 1 ${esc(code)} = ${esc(o.displayRate)} ${esc(o.displayCurrency)} (indicative rate).</p>` : ""}
<p><b>Payment:</b> ${esc(o.method)} (${esc(o.methodDetail)}) · Ref ${esc(o.paymentId)}</p>
<p class="muted">License key(s) are delivered to the email and WhatsApp number above. Demo receipt — no real payment was made.</p></body></html>`;
}

function Confirmation({ order: o, onClose, toast }) {
  const { t, dev, val, locale } = useT();
  const c = o.customer;
  const methodLabel = { UPI: t("upi"), "Credit/Debit Card": t("card"), "Net Banking": t("netbanking"), Wallet: t("tabWallet") }[o.method] || o.method;
  const money = (n) => fmtMoney(n, o.currency || "USD", locale);
  const local = o.displayCurrency && o.displayCurrency !== (o.currency || "USD") ? fmtMoney(o.total * o.displayRate, o.displayCurrency, locale) : null;
  const download = async () => {
    const r = await offerFile(`ShieldVault-Receipt-${o.id}.html`, receiptHTML(o), "text/html");
    if (r === "copied") toast(t("tReceipt"));
  };
  const print = () => {
    try {
      const w = window.open("", "_blank");
      if (w) { w.document.write(receiptHTML(o)); w.document.close(); w.focus(); w.print(); return; }
    } catch {}
    try { window.print(); } catch {}
    download();
  };
  const copyId = async () => { try { await navigator.clipboard.writeText(o.id); toast(t("tIdCopied")); } catch {} };
  return (
    <div className="relative overflow-hidden p-5 sm:p-7">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden">
        {Array.from({ length: 26 }).map((_, i) => (
          <span key={i} className="sv-confetti absolute block h-2 w-1.5 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: ["#6366f1", "#8b5cf6", "#10b981", "#f59e0b", "#ec4899"][i % 5], animationDelay: `${(i % 7) * 0.12}s` }} />
        ))}
      </div>
      <div className="relative text-center">
        <div className="sv-pop mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-xl shadow-emerald-500/40"><Check className="h-8 w-8" strokeWidth={3} /></div>
        <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900">{t("success")}</h2>
        <p className="mt-1 text-sm text-slate-500">{fill(t("sentTo"), { email: <b className="text-slate-700"><bdi>{c.email}</bdi></b>, mobile: <b className="text-slate-700"><bdi>{c.dial} {c.mobile}</bdi></b> })}</p>
        <button onClick={copyId} className="mt-3 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-1.5 font-mono text-sm font-bold text-indigo-700 transition hover:bg-indigo-100">{o.id}<Copy className="h-3.5 w-3.5" /></button>
      </div>

      <div className="relative mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200 text-sm">
        {[
          [t("rProduct"), `${o.productName} × ${o.qty}`],
          [t("rPlan"), `${val(o.validity)} · ${dev(o.devices)}`],
          [t("rCustomer"), c.name],
          ...(o.corporate ? [[t("rCompany"), o.corporate.company + (o.corporate.taxId ? ` · ${o.corporate.taxId}` : "")]] : []),
          [t("rContact"), `${c.email} · ${c.dial} ${c.mobile}`],
          [t("rAddress"), formatAddress(c, locale)],
          [t("rPayment"), `${methodLabel} · ${o.methodDetail}`],
          [t("rDate"), fmtDate(o.createdAt, locale)],
        ].map(([k, v]) => (
          <div key={k} className="flex gap-4 px-4 py-2.5"><span className="w-24 shrink-0 text-slate-400">{k}</span><span className="min-w-0 break-words font-medium text-slate-800">{v}</span></div>
        ))}
        <div className="space-y-1 bg-slate-50/70 px-4 py-3">
          <div className="flex justify-between text-slate-500"><span>{t("subtotal")}</span><bdi>{money(o.subtotal)}</bdi></div>
          {o.discount > 0 && <div className="flex justify-between font-semibold text-emerald-600"><span>{t("coDiscount", { n: o.discountRate })}</span><bdi>−{money(o.discount)}</bdi></div>}
          <div className="flex justify-between text-slate-500"><span>{t("tax", { r: o.taxRate })}</span><bdi>{money(o.tax)}</bdi></div>
          <div className="flex justify-between text-base font-bold text-slate-900"><span>{t("totalPaid")}</span><bdi>{money(o.total)}</bdi></div>
          {local && <div className="flex justify-between text-xs font-semibold text-indigo-600"><span>{t("approxNote")}</span><bdi className="flex items-center gap-1.5"><Flag c={CUR_FLAG[o.displayCurrency]} className="h-3 w-[18px]" />≈ {local}</bdi></div>}
        </div>
      </div>

      <div className="relative mt-5 grid gap-2 sm:grid-cols-2">
        <button onClick={print} className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110"><Printer className="h-4 w-4" />{t("printReceipt")}</button>
        <button onClick={onClose} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">{t("contShop")}</button>
      </div>
    </div>
  );
}

/* ------------------------------ ADMIN PANEL (English, USD) ------------------------------ */
const EMPTY_FORM = { name: "", brand: "", image: "", mrp: "", price: "", validity: "1 Year", devices: "1", category: "Total Security", description: "", features: "" };
const orderCur = (o) => o.currency || "INR"; // orders before the USD switch were in INR

function AdminApp({ products, setProducts, orders, setOrders, onClose, onLogout, toast, ratesRaw, setRatesRaw, taxRaw, setTaxRaw, rates, quotes, setQuotes, corpRaw, setCorpRaw, payRaw, setPayRaw, onRefresh }) {
  const [tab, setTab] = useState("add");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [fErr, setFErr] = useState({});
  const [confirmDel, setConfirmDel] = useState(null);
  const [oq, setOq] = useState("");
  const [delQ, setDelQ] = useState(null);
  const toUSD = (o) => (o.status === "Pending" ? 0 : o.usdTotal ?? (orderCur(o) === "USD" ? o.total : o.total / (rates[orderCur(o)] || 1)));
  const revenue = orders.reduce((s, o) => s + toUSD(o), 0);

  const setF = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const onFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { setFErr((x) => ({ ...x, image: "Image must be under 1.5 MB (it is saved in your browser)" })); return; }
    const r = new FileReader();
    r.onload = () => { setForm((f) => ({ ...f, image: String(r.result) })); setFErr((x) => ({ ...x, image: "" })); };
    r.readAsDataURL(file);
    // PRODUCTION: upload to Supabase Storage instead: supabase.storage.from("product-images").upload(path, file)
  };

  const publish = (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 3) er.name = "Required";
    if (form.brand.trim().length < 2) er.brand = "Required";
    if (!(+form.mrp > 0)) er.mrp = "Enter MRP in USD";
    if (!(+form.price > 0)) er.price = "Enter price in USD";
    if (+form.price > +form.mrp) er.price = "Selling price must not exceed MRP";
    setFErr(er);
    if (Object.keys(er).length) return;
    const data = {
      name: form.name.trim(), brand: form.brand.trim(), image: form.image.trim(), mrp: r2(form.mrp), price: r2(form.price),
      validity: form.validity, devices: Math.round(+form.devices), category: form.category, description: form.description.trim(),
      features: form.features.split(",").map((s) => s.trim()).filter(Boolean),
    };
    // PRODUCTION: await supabase.from("products").upsert({ id, ...data })
    if (editId) { setProducts((ps) => ps.map((p) => (p.id === editId ? { ...p, ...data } : p))); toast("Product updated"); }
    else { setProducts((ps) => [{ id: "p_" + uid(), ...data, inStock: true, grad: ps.length % GRADS.length, rating: null }, ...ps]); toast("Antivirus published to the store"); }
    setForm(EMPTY_FORM); setEditId(null); setTab("manage");
  };

  const startEdit = (p) => {
    setEditId(p.id);
    setForm({ name: p.name, brand: p.brand, image: p.image || "", mrp: String(p.mrp), price: String(p.price), validity: p.validity, devices: String(p.devices), category: p.category || "Antivirus", description: p.description || "", features: (p.features || []).join(", ") });
    setFErr({}); setTab("add");
  };

  const filteredOrders = orders.filter((o) => !oq || [o.id, o.customer.name, o.customer.email, o.customer.mobile, o.productName, o.customer.country].join(" ").toLowerCase().includes(oq.toLowerCase()));

  const exportCSV = async () => {
    const head = ["Order ID", "Date/Time", "Customer Name", "Company", "Company Tax ID", "Email", "Phone", "Country", "Address", "Antivirus", "Quantity", "Unit Price", "Subtotal", "Corporate Discount", "Tax %", "Tax", "Total Paid", "Currency", "Customer Currency", "Approx. in Customer Currency", "Payment Method", "Payment Detail", "Status"];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = orders.map((o) => [o.id, fmtDate(o.createdAt, "en-GB"), o.customer.name, o.corporate?.company || "", o.corporate?.taxId || "", o.customer.email, `${o.customer.dial || "+91"} ${o.customer.mobile}`, COUNTRY_EN[o.customer.country || "IN"], formatAddress(o.customer, "en"), o.productName, o.qty, o.unitPrice, o.subtotal, o.discount || 0, o.taxRate ?? 18, o.tax ?? o.gst, o.total, orderCur(o), o.displayCurrency || orderCur(o), o.displayCurrency ? r2(o.total * o.displayRate) : o.total, o.method, o.methodDetail, o.status].map(q).join(","));
    const csv = "﻿" + [head.map(q).join(","), ...rows].join("\n");
    const d = new Date();
    const r = await offerFile(`shieldvault-orders-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.csv`, csv, "text/csv");
    toast(r === "copied" ? "CSV copied to clipboard" : r === "declined" ? "Export cancelled" : `Exported ${orders.length} orders`);
  };

  const tabs = [["add", editId ? "Edit Product" : "Add Product", PlusCircle], ["manage", `Products (${products.length})`, Package], ["orders", `Orders (${orders.length})`, ClipboardList], ["quotes", `Corporate Quotes (${quotes.length})`, Building2], ["rates", "Rates & Offers", Coins]];

  return (
    <div dir="ltr" lang="en" className="min-h-screen bg-slate-100 text-slate-800 antialiased">
      <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-lg shadow-slate-900/20">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600"><Shield className="h-5 w-5" /></span>
          <div className="min-w-0">
            <div className="font-display text-[17px] font-bold leading-tight">ShieldVault <span className="text-indigo-300">Admin</span></div>
            <div className="flex items-center gap-1.5 truncate font-mono text-[11px] text-slate-400"><Lock className="h-3 w-3 shrink-0" />{adminAddress()}</div>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {onRefresh && <button onClick={() => { onRefresh(); toast("Refreshed"); }} className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"><RefreshCw className="h-4 w-4" /><span className="hidden sm:inline">Refresh</span></button>}
            <button onClick={onClose} className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">View store</span></button>
            <button onClick={onLogout} className="flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-semibold text-white transition hover:bg-white/20"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Lock</span></button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-6 lg:py-8">
        <aside className="mb-4 lg:mb-0">
          <div className="mb-3 hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 lg:block">
            <div className="text-xs font-medium text-slate-500">Revenue (USD)</div>
            <div className="font-display text-2xl font-extrabold text-slate-900">{usdEN(revenue)}</div>
            <div className="mt-1 text-xs text-slate-500">{orders.length} orders · {quotes.filter((q) => q.status === "New").length} new quotes</div>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200 lg:sticky lg:top-24 lg:flex-col">
            {tabs.map(([k, l, I]) => (
              <button key={k} onClick={() => setTab(k)} className={cx("flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold transition lg:w-full", tab === k ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "text-slate-600 hover:bg-slate-100")}><I className="h-4 w-4 shrink-0" />{l}</button>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">

      {/* TAB 1 — ADD / EDIT */}
      {tab === "add" && (
        <form onSubmit={publish} className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_300px]">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Antivirus Name" error={fErr.name}><input className={inputCls(fErr.name)} value={form.name} onChange={setF("name")} placeholder="e.g. K7 Total Security" /></Field>
            <Field label="Brand Name" error={fErr.brand}><input className={inputCls(fErr.brand)} value={form.brand} onChange={setF("brand")} placeholder="e.g. K7" /></Field>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Product Image <span className="font-normal text-slate-400">(URL or upload)</span></span>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className={inputCls(false)} value={form.image.startsWith("data:") ? "" : form.image} onChange={setF("image")} placeholder={form.image.startsWith("data:") ? "Uploaded image selected" : "https://…/banner.jpg"} />
                <label className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50">
                  <Upload className="h-4 w-4" />Upload<input type="file" accept="image/*" onChange={onFile} className="hidden" />
                </label>
                {form.image && <button type="button" onClick={() => setForm((f) => ({ ...f, image: "" }))} className="shrink-0 rounded-xl px-3 text-sm text-slate-500 hover:text-rose-600">Remove</button>}
              </div>
              {fErr.image && <span className="mt-1 block text-xs text-rose-600">{fErr.image}</span>}
            </div>
            <Field label="Regular MRP (USD $)" error={fErr.mrp}><input type="number" min="0" step="0.01" className={inputCls(fErr.mrp)} value={form.mrp} onChange={setF("mrp")} placeholder="199.99" /></Field>
            <Field label="Selling Price (USD $)" error={fErr.price}><input type="number" min="0" step="0.01" className={inputCls(fErr.price)} value={form.price} onChange={setF("price")} placeholder="119.99" /></Field>
            {+form.price > 0 && (
              <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                {CURRENCIES.filter((c) => c.code !== "USD").map((c) => (
                  <span key={c.code} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"><Flag c={c.flag} className="h-3 w-[18px]" />≈ {fmtMoney(+form.price * (rates[c.code] || 0), c.code, "en-US")}</span>
                ))}
              </div>
            )}
            <Field label="License Validity">
              <select className={inputCls(false)} value={form.validity} onChange={setF("validity")}>{["1 Year", "2 Years", "3 Years", "Lifetime"].map((v) => <option key={v}>{v}</option>)}</select>
            </Field>
            <Field label="Device Coverage">
              <select className={inputCls(false)} value={form.devices} onChange={setF("devices")}>{[1, 2, 3, 5, 10].map((v) => <option key={v} value={v}>{deviceLabel(v)}</option>)}</select>
            </Field>
            <div className="sm:col-span-2"><Field label="Category">
              <select className={inputCls(false)} value={form.category} onChange={setF("category")}>{["Total Security", "Internet Security", "Antivirus"].map((v) => <option key={v}>{v}</option>)}</select>
            </Field></div>
            <div className="sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-slate-700">Description</span>
              <textarea rows={3} className={inputCls(false)} value={form.description} onChange={setF("description")} placeholder="Short description shown to customers" /></div>
            <div className="sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-slate-700">Key Features <span className="font-normal text-slate-400">(comma-separated)</span></span>
              <input className={inputCls(false)} value={form.features} onChange={setF("features")} placeholder="Anti-Ransomware, Safe Banking, Firewall" /></div>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110">
                {editId ? <><Check className="h-4 w-4" />Save Changes</> : <><Sparkles className="h-4 w-4" />Publish Antivirus</>}
              </button>
              {editId && <button type="button" onClick={() => { setEditId(null); setForm(EMPTY_FORM); setFErr({}); }} className="rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>}
            </div>
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Live preview</div>
            <div className="pointer-events-none">
              <ProductCard preview onBuy={() => {}} p={{
                id: "preview", name: form.name || "Antivirus name", brand: form.brand || "Brand", image: form.image, mrp: +form.mrp || 0, price: +form.price || 0,
                validity: form.validity, devices: +form.devices || 1, category: form.category, grad: products.length % GRADS.length,
                features: form.features ? form.features.split(",").map((s) => s.trim()).filter(Boolean) : ["Feature one", "Feature two"], inStock: true,
              }} />
            </div>
          </div>
        </form>
      )}

      {/* TAB 2 — MANAGE */}
      {tab === "manage" && (
        <div className="space-y-3 p-5 sm:p-6">
          {products.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No products yet. Add your first antivirus.</p>}
          {products.map((p) => (
            <div key={p.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-slate-300 sm:flex-row sm:items-center">
              <div className="h-16 w-full shrink-0 overflow-hidden rounded-xl sm:w-24"><Banner p={p} compact /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-slate-900">{p.name}</div>
                <div className="text-xs text-slate-500">{p.brand} · {p.validity} · {deviceLabel(p.devices)} · {p.category}</div>
                <div className="mt-0.5 text-sm"><span className="font-bold text-slate-900">{usdEN(p.price)}</span> <span className="text-xs text-slate-400 line-through">{usdEN(p.mrp)}</span></div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => { setProducts((ps) => ps.map((x) => (x.id === p.id ? { ...x, inStock: !x.inStock } : x))); toast(`${p.name} marked ${p.inStock ? "Out of Stock" : "In Stock"}`); }}
                  className={cx("flex items-center gap-2 rounded-full px-1 py-1 pr-3 text-xs font-semibold transition", p.inStock ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600")} role="switch" aria-checked={p.inStock}>
                  <span className={cx("relative h-5 w-9 rounded-full transition", p.inStock ? "bg-emerald-500" : "bg-slate-300")}><span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", p.inStock ? "left-[18px]" : "left-0.5")} /></span>
                  {p.inStock ? "In Stock" : "Out of Stock"}
                </button>
                <button onClick={() => startEdit(p)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-indigo-200 hover:text-indigo-600" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                {confirmDel === p.id ? (
                  <span className="flex items-center gap-1">
                    <button onClick={() => { setProducts((ps) => ps.filter((x) => x.id !== p.id)); setConfirmDel(null); toast("Product deleted"); }} className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white">Delete</button>
                    <button onClick={() => setConfirmDel(null)} className="rounded-xl px-2 py-2 text-xs text-slate-500">Cancel</button>
                  </span>
                ) : (
                  <button onClick={() => setConfirmDel(p.id)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            </div>
          ))}
          {products.length > 0 && (
            <button onClick={() => { setProducts(SEED); toast("Catalogue reset to sample products"); }} className="mt-2 text-xs font-medium text-slate-400 hover:text-slate-600">Reset catalogue to sample products</button>
          )}
        </div>
      )}

      {/* TAB 3 — ORDERS */}
      {tab === "orders" && (
        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-3">
            {[["Orders", orders.length], ["Licenses sold", orders.reduce((s, o) => s + o.qty, 0)], ["Revenue (USD)", usdEN(revenue)]].map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-3.5">
                <div className="text-xs font-medium text-slate-500">{k}</div><div className="mt-0.5 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-100">
              <Search className="h-4 w-4 text-slate-400" /><input value={oq} onChange={(e) => setOq(e.target.value)} placeholder="Search order ID, name, email, phone, country…" className="w-full bg-transparent py-2.5 text-[15px] outline-none" />
            </div>
            <button onClick={exportCSV} disabled={!orders.length} className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-500/25 transition hover:bg-emerald-700 disabled:opacity-40"><Download className="h-4 w-4" />Export Orders to CSV</button>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <ClipboardList className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-600">{orders.length ? "No orders match your search" : "No orders yet"}</p>
              {!orders.length && <p className="text-xs text-slate-400">Orders placed through “Buy Now” appear here instantly.</p>}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>{["Order ID", "Date / Time", "Customer", "Email", "Phone", "Country / Address", "Antivirus", "Qty", "Total Paid", "Status"].map((h) => <th key={h} className="whitespace-nowrap px-3 py-3">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((o) => (
                    <tr key={o.id} className="align-top transition hover:bg-indigo-50/30">
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-bold text-indigo-700">{o.id}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{fmtDate(o.createdAt, "en-GB")}</td>
                      <td className="px-3 py-3 font-medium text-slate-900">{o.customer.name}{o.corporate && <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700"><Building2 className="h-3 w-3" />{o.corporate.company}</div>}</td>
                      <td className="px-3 py-3 text-slate-600">{o.customer.email}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">{o.customer.dial || "+91"} {o.customer.mobile}</td>
                      <td className="max-w-[260px] px-3 py-3 text-xs text-slate-500">
                        <div className="mb-0.5 flex items-center gap-1.5 font-semibold text-slate-700"><Flag c={COUNTRY_FLAG[o.customer.country || "IN"]} className="h-3 w-[18px]" />{COUNTRY_EN[o.customer.country || "IN"]}</div>
                        {formatAddress(o.customer, "en")}
                      </td>
                      <td className="px-3 py-3 text-slate-700">{o.productName}<div className="text-xs text-slate-400">{o.method}</div></td>
                      <td className="px-3 py-3 text-center font-semibold">{o.qty}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <div className="font-bold text-slate-900">{fmtMoney(o.total, orderCur(o), "en-US")}</div>
                        {o.displayCurrency && o.displayCurrency !== orderCur(o) && <div className="text-xs text-slate-400">≈ {fmtMoney(o.total * o.displayRate, o.displayCurrency, "en-US")}</div>}
                        <div className="text-[11px] text-slate-400">tax {o.taxRate ?? 18}%</div>
                        {o.discount > 0 && <div className="text-[11px] font-semibold text-emerald-600">−{o.discountRate}% corporate</div>}
                      </td>
                      <td className="px-3 py-3">
                        <select value={o.status} onChange={(e) => { const v = e.target.value; setOrders((os) => os.map((x) => (x.id === o.id ? { ...x, status: v } : x))); }}
                          className={cx("rounded-full border-0 px-2.5 py-1 text-xs font-semibold outline-none ring-1", o.status === "Pending" ? "bg-amber-50 text-amber-700 ring-amber-200" : o.status === "Paid" ? "bg-indigo-50 text-indigo-700 ring-indigo-100" : o.status === "License Sent" ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : "bg-rose-50 text-rose-600 ring-rose-100")}>
                          {["Pending", "Paid", "License Sent", "Refunded"].map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4 — CORPORATE QUOTES */}
      {tab === "quotes" && (
        <div className="p-5 sm:p-6">
          <div className="mb-4">
            <div className="font-semibold text-slate-900">Corporate bulk quote requests</div>
            <div className="text-xs text-slate-500">Sent from the “Get a bulk quote” form on the storefront. Reply by email, then update the status.</div>
          </div>
          {quotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <Building2 className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-600">No quote requests yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>{["Quote ID", "Date", "Company", "Contact", "Country", "Product × Qty", "Est. value", "Status", ""].map((h) => <th key={h} className="whitespace-nowrap px-3 py-3">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quotes.map((q) => (
                    <tr key={q.id} className="align-top transition hover:bg-indigo-50/30">
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-bold text-indigo-700">{q.id}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{fmtDate(q.createdAt, "en-GB")}</td>
                      <td className="px-3 py-3 font-medium text-slate-900">{q.company}{q.message && <div className="mt-1 max-w-[220px] text-xs font-normal text-slate-500">“{q.message}”</div>}</td>
                      <td className="px-3 py-3 text-slate-600">{q.contact}<div className="text-xs text-slate-500">{q.email}</div><div className="whitespace-nowrap text-xs text-slate-500">{q.dial} {q.phone}</div></td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600"><span className="inline-flex items-center gap-1.5"><Flag c={COUNTRY_FLAG[q.country]} className="h-3 w-[18px]" />{COUNTRY_EN[q.country]}</span></td>
                      <td className="px-3 py-3 text-slate-700">{q.productName}<div className="text-xs font-semibold text-slate-500">× {q.qty} licenses</div></td>
                      <td className="whitespace-nowrap px-3 py-3"><div className="font-bold text-slate-900">{usdEN(q.estUsd)}</div><div className="text-[11px] font-semibold text-emerald-600">after {q.discountRate}% off</div></td>
                      <td className="px-3 py-3">
                        <select value={q.status} onChange={(e) => { const v = e.target.value; setQuotes((qs) => qs.map((x) => (x.id === q.id ? { ...x, status: v } : x))); }}
                          className={cx("rounded-full border-0 px-2.5 py-1 text-xs font-semibold outline-none ring-1", q.status === "New" ? "bg-amber-50 text-amber-700 ring-amber-200" : q.status === "Won" ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : q.status === "Lost" ? "bg-rose-50 text-rose-600 ring-rose-100" : "bg-indigo-50 text-indigo-700 ring-indigo-100")}>
                          {["New", "Quoted", "Won", "Lost"].map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        {delQ === q.id ? (
                          <span className="flex items-center gap-1"><button onClick={() => { setQuotes((qs) => qs.filter((x) => x.id !== q.id)); setDelQ(null); toast("Quote deleted"); }} className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white">Delete</button><button onClick={() => setDelQ(null)} className="px-1.5 text-xs text-slate-500">Cancel</button></span>
                        ) : (
                          <button onClick={() => setDelQ(q.id)} aria-label="Delete quote" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5 — RATES & OFFERS */}
      {tab === "rates" && (
        <div className="p-5 sm:p-6">
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 sm:flex-row sm:items-center">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span className="flex-1">These are sample values. Product prices are stored in USD; exchange rates only change the approximate local price shown to shoppers. Tax is added by the customer's billing country. Changes save instantly.</span>
            <button onClick={() => { setRatesRaw({ ...DEFAULT_RATES }); setTaxRaw({ ...DEFAULT_TAX }); setCorpRaw({ ...DEFAULT_CORP }); setPayRaw({ ...DEFAULT_PAY }); toast("Rates reset to sample values"); }} className="shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100">Reset to samples</button>
          </div>
          <section className="mb-6 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4">
            <div className="flex items-center gap-2 font-semibold text-slate-900"><Building2 className="h-4 w-4 text-indigo-500" />Corporate bulk offer</div>
            <p className="mt-1 text-xs text-slate-500">Shown on the storefront card and applied at checkout when “Company / office order” is ticked and the quantity reaches the minimum.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Discount (%)"><input type="number" min="0" max="90" step="0.5" className={inputCls(false)} value={corpRaw.discount} onChange={(e) => setCorpRaw((c) => ({ ...c, discount: e.target.value }))} /></Field>
              <Field label="Minimum licenses"><input type="number" min="1" step="1" className={inputCls(false)} value={corpRaw.minQty} onChange={(e) => setCorpRaw((c) => ({ ...c, minQty: e.target.value }))} /></Field>
            </div>
          </section>
          <section className="mb-6 rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 font-semibold text-slate-900"><Globe className="h-4 w-4 text-indigo-500" />International payments</div>
            <p className="mt-1 text-xs text-slate-500">India always pays in INR (UPI, RuPay, net banking). Other countries pay in the shopper's selected currency when it is ticked here, otherwise in USD. Each currency must also be enabled in your Razorpay dashboard.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {CHARGEABLE.map((c) => {
                const on = c === "USD" || (payRaw.chargeCurrencies || []).includes(c);
                return (
                  <label key={c} className={cx("flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition", on ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600 hover:border-slate-300", c === "USD" && "cursor-not-allowed opacity-80")}>
                    <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={on} disabled={c === "USD"}
                      onChange={(e) => setPayRaw((p) => { const set = new Set(p.chargeCurrencies || ["USD"]); e.target.checked ? set.add(c) : set.delete(c); set.add("USD"); return { ...p, chargeCurrencies: [...set] }; })} />
                    <Flag c={CUR_FLAG[c]} className="h-3.5 w-5" />{c}
                  </label>
                );
              })}
            </div>
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 font-semibold text-slate-900"><Coins className="h-4 w-4 text-indigo-500" />Exchange rates <span className="font-normal text-slate-400">· 1 USD =</span></div>
              <div className="divide-y divide-slate-100">
                {CURRENCIES.map((c) => (
                  <label key={c.code} className="flex items-center gap-3 px-4 py-2.5">
                    <Flag c={c.flag} className="h-5 w-7" />
                    <span className="w-12 font-semibold text-slate-800">{c.code}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{curName(c.code, "en")}</span>
                    <input type="number" min="0" step="any" disabled={c.code === "USD"} value={ratesRaw[c.code] ?? ""} onChange={(e) => setRatesRaw((r) => ({ ...r, [c.code]: e.target.value }))}
                      className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-right text-[15px] tabular-nums outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400" />
                  </label>
                ))}
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 font-semibold text-slate-900"><Percent className="h-4 w-4 text-indigo-500" />Tax rate by billing country <span className="font-normal text-slate-400">· %</span></div>
              <div className="divide-y divide-slate-100">
                {Object.keys(COUNTRIES).map((k) => (
                  <label key={k} className="flex items-center gap-3 px-4 py-2.5">
                    <Flag c={COUNTRY_FLAG[k]} className="h-5 w-7" />
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{COUNTRY_EN[k]}</span>
                    <input type="number" min="0" max="100" step="0.1" value={taxRaw[k] ?? ""} onChange={(e) => setTaxRaw((r) => ({ ...r, [k]: e.target.value }))}
                      className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-right text-[15px] tabular-nums outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100" />
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  );
}

/* ===================== ROUTING: storefront vs admin "subdomain" =====================
 * The admin dashboard is a separate page. It opens when:
 *   • the host starts with "admin."  (e.g. admin.yourstore.com → add it as a domain in Vercel)
 *   • the path is /admin            (e.g. yourstore.com/admin — see vercel.json rewrites)
 *   • the hash is #admin            (works anywhere, e.g. inside the Claude artifact)
 * NOTE: a real subdomain has its own localStorage. Connect Supabase (see header) so the
 * admin subdomain and the storefront share products, orders and quotes.
 * ==================================================================================== */
const getRoute = () => {
  try {
    const p = location.pathname.replace(/\/+$/, "");
    return location.hostname.startsWith("admin.") || p.endsWith("/admin") || location.hash === "#admin" ? "admin" : "store";
  } catch { return "store"; }
};
const adminAddress = () => {
  try {
    if (location.hostname.startsWith("admin.")) return location.hostname;
    if (/\/admin\/?$/.test(location.pathname)) return location.host + "/admin";
    return "#admin";
  } catch { return "admin"; }
};

/* ----------------------- Corporate bulk-offer card (hero) ----------------------- */
function CorporateCard({ onQuote }) {
  const { t, corp } = useT();
  return (
    <div className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 text-white shadow-2xl shadow-indigo-900/20">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-black/10" />
      <div className="relative flex items-start justify-between gap-3">
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xl bg-white/15 px-2.5 py-1 text-[11px] font-semibold leading-tight ring-1 ring-white/25"><Building2 className="h-3.5 w-3.5 shrink-0" /><span>{t("corpTag")}</span></span>
        <span className="shrink-0 rounded-xl bg-amber-300 px-2.5 py-1.5 font-display text-lg font-extrabold leading-none text-slate-900 shadow-lg">{t("corpOff", { n: corp.discount })}</span>
      </div>
      <h3 className="relative mt-3 font-display text-xl font-extrabold leading-tight">{t("corpTitle")}</h3>
      <p className="relative mt-1 text-sm text-white/85">{t("corpSub", { q: corp.minQty })}</p>
      <ul className="relative mt-3 space-y-1.5 text-sm">
        {[t("corpB1"), t("corpB2"), t("corpB3")].map((x) => (
          <li key={x} className="flex items-start gap-2"><span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/20"><Check className="h-2.5 w-2.5" strokeWidth={3} /></span>{x}</li>
        ))}
      </ul>
      <div className="relative mt-auto pt-4">
        <button onClick={onQuote} className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-bold text-indigo-700 shadow-lg transition hover:bg-indigo-50 active:scale-[.98]"><Mail className="h-4 w-4" />{t("corpQuote")}</button>
        <p className="mt-2 text-center text-[11px] text-white/75">{t("corpHint")}</p>
      </div>
    </div>
  );
}

/* ----------------------- Corporate bulk-quote request form ----------------------- */
function QuoteModal({ products, onClose, onSubmit }) {
  const { t, lang, locale, usd, conv, cur, corp } = useT();
  const first = products.find((p) => p.inStock) || products[0];
  const [f, setF] = useState(() => ({ company: "", contact: "", email: "", country: LANG_COUNTRY[lang] || "US", phone: "", productId: first ? first.id : "", qty: String(Math.max(corp.minQty, 10)), message: "" }));
  const [touched, setTouched] = useState({});
  const [done, setDone] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const C = COUNTRIES[f.country] || COUNTRIES.US;
  const product = products.find((p) => p.id === f.productId) || first;
  const qty = Math.max(0, Math.round(+f.qty || 0));
  const est = product ? r2(product.price * qty * (1 - corp.discount / 100)) : 0;
  const e = {};
  if (f.company.trim().length < 2) e.company = t("eRequired");
  if (f.contact.trim().length < 3) e.contact = t("eName");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = t("eEmail");
  if (!C.phone.test(normPhone(f.phone))) e.phone = t("eMobile", { ex: C.phEx });
  if (qty < corp.minQty) e.qty = t("qMin", { q: corp.minQty });
  const err = (k) => touched[k] && e[k];
  const set = (k) => (ev) => { const v = ev.target.value; setF((x) => ({ ...x, [k]: k === "phone" ? v.replace(/\D/g, "").slice(0, 12) : v })); };
  const blur = (k) => () => setTouched((x) => ({ ...x, [k]: true }));
  const countryOpts = useMemo(() => Object.keys(COUNTRIES).map((k) => [k, regionName(k, locale)]).sort((a, b) => a[1].localeCompare(b[1], locale)), [locale]);
  const submit = (ev) => {
    ev.preventDefault();
    if (Object.keys(e).length) { setTouched({ company: 1, contact: 1, email: 1, phone: 1, qty: 1 }); return; }
    const q = {
      id: "Q-" + newOrderId().slice(3), createdAt: new Date().toISOString(), company: f.company.trim(), contact: f.contact.trim(), email: f.email.trim(),
      country: f.country, dial: C.dial, phone: normPhone(f.phone), productId: product ? product.id : "", productName: product ? product.name : "",
      qty, discountRate: corp.discount, estUsd: est, message: f.message.trim(), status: "New",
    };
    // LIVE: saved to the Supabase "quotes" table (see App → submitQuote).
    setSending(true); setSendErr("");
    Promise.resolve(onSubmit(q)).then(() => setDone(q)).catch((err) => setSendErr(err.message || String(err))).finally(() => setSending(false));
  };
  return (
    <Modal open onClose={onClose}>
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-5 text-white sm:px-6">
        <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-white/10" />
        <button onClick={onClose} aria-label="Close" className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-xl text-white/80 transition hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/25"><Building2 className="h-3.5 w-3.5" />{t("corpTag")} · {t("corpOff", { n: corp.discount })}</span>
        <h2 className="relative mt-2 pe-8 font-display text-2xl font-extrabold leading-tight">{t("qTitle")}</h2>
        <p className="relative mt-1 text-sm text-white/85">{t("qSub")}</p>
      </div>
      {done ? (
        <div className="p-6 text-center sm:p-8">
          <div className="sv-pop mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-xl shadow-emerald-500/40"><Check className="h-7 w-7" strokeWidth={3} /></div>
          <h3 className="mt-4 font-display text-xl font-extrabold text-slate-900">{t("qThanks")}</h3>
          <p className="mt-1 text-sm text-slate-500">{fill(t("qThanksSub"), { email: <b className="text-slate-700"><bdi>{done.email}</bdi></b> })}</p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-1.5 font-mono text-sm font-bold text-indigo-700">{done.id}</div>
          <button onClick={onClose} className="mt-5 block w-full rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">{t("contShop")}</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2"><Field label={t("fCompany")} icon={Building2} error={err("company")}><input className={inputCls(err("company"))} value={f.company} onChange={set("company")} onBlur={blur("company")} autoComplete="organization" /></Field></div>
          <Field label={t("qContact")} icon={User} error={err("contact")}><input className={inputCls(err("contact"))} value={f.contact} onChange={set("contact")} onBlur={blur("contact")} autoComplete="name" /></Field>
          <Field label={t("fEmail")} icon={Mail} error={err("email")}><input dir="ltr" type="email" className={inputCls(err("email"))} value={f.email} onChange={set("email")} onBlur={blur("email")} placeholder="it@company.com" autoComplete="email" /></Field>
          <Field label={t("fCountry")} icon={Globe}>
            <div className="relative">
              <Flag c={COUNTRY_FLAG[f.country]} className="pointer-events-none absolute start-3 top-1/2 h-4 w-6 -translate-y-1/2" />
              <select className={cx(inputCls(false), "ps-11")} value={f.country} onChange={set("country")}>{countryOpts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
            </div>
          </Field>
          <Field label={t("fMobile")} icon={Phone} error={err("phone")}>
            <div className="flex" dir="ltr"><span className="flex items-center gap-1.5 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-500">{C.dial}</span>
              <input inputMode="tel" className={cx(inputCls(err("phone")), "rounded-l-none")} value={f.phone} onChange={set("phone")} onBlur={blur("phone")} placeholder={C.phEx} autoComplete="tel-national" /></div>
          </Field>
          <Field label={t("qProduct")} icon={Package}>
            <select className={inputCls(false)} value={f.productId} onChange={set("productId")}>{products.map((p) => <option key={p.id} value={p.id}>{p.name} — {usd(p.price)}</option>)}</select>
          </Field>
          <Field label={t("qQty")} error={err("qty")}>
            <input type="number" inputMode="numeric" min={corp.minQty} step="1" className={inputCls(err("qty"))} value={f.qty} onChange={set("qty")} onBlur={blur("qty")} />
          </Field>
          <div className="sm:col-span-2"><Field label={t("qMsg")} required={false}><textarea rows={3} className={inputCls(false)} value={f.message} onChange={set("message")} /></Field></div>
          {product && qty >= corp.minQty && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:col-span-2">
              <span>{t("qEst", { n: corp.discount })} · {qty} × {product.brand}</span>
              <span className="font-bold"><bdi className="tabular-nums">{usd(est)}</bdi>{cur !== "USD" && <span className="ms-2 text-xs font-semibold text-emerald-700"><bdi>≈ {conv(est)}</bdi></span>}</span>
            </div>
          )}
          {sendErr && <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2"><AlertCircle className="h-4 w-4 shrink-0" />{sendErr}</div>}
          <button type="submit" disabled={sending} className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 active:scale-[.99] disabled:opacity-70 sm:col-span-2">{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}{t("qSend")}</button>
        </form>
      )}
    </Modal>
  );
}

/* ----------------------- Admin login page (separate screen) ----------------------- */
function AdminLogin({ onOk, onLiveLogin, onBack }) {
  const [pin, setPin] = useState("");
  const [bad, setBad] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  const submit = async (e) => {
    e.preventDefault();
    if (onLiveLogin) { setBusy(true); setMsg(""); const err = await onLiveLogin(email.trim(), password); setBusy(false); if (err) { setMsg(err); setPassword(""); } return; }
    if (pin === ADMIN_PIN) onOk(); else { setBad(true); setPin(""); }
  };
  const field = "mt-2 block w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-3 text-[15px] text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/30";
  return (
    <div dir="ltr" lang="en" className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-950 px-4 py-10 text-white">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] max-w-[150vw] -translate-x-1/2 rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-64 w-64 rounded-full bg-fuchsia-600/20 blur-3xl" />
      <form onSubmit={submit} className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-white/5 p-7 text-center shadow-2xl backdrop-blur-xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/40"><Lock className="h-6 w-6" /></div>
        <div className="mt-4 font-display text-xl font-bold">ShieldVault <span className="text-indigo-300">Admin</span></div>
        <div className="mt-0.5 font-mono text-xs text-slate-400">{adminAddress()}</div>
        {onLiveLogin ? (
          <div className="mt-5 text-start">
            <label className="block text-xs font-medium text-slate-300">Email<input ref={ref} type="email" autoComplete="username" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="mt-3 block text-xs font-medium text-slate-300">Password<input type="password" autoComplete="current-password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            {msg && <p className="mt-3 rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-300">{msg}</p>}
            <button type="submit" disabled={busy || !email || !password} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500 disabled:opacity-40">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Sign in</button>
          </div>
        ) : (<>
        <p className="mt-5 text-sm text-slate-300">Enter your 4-digit admin PIN</p>
        <input ref={ref} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 4)); setBad(false); }} inputMode="numeric" type="password" aria-label="Admin PIN"
          className={cx("mx-auto mt-3 block w-44 rounded-2xl border bg-white/5 py-3 text-center font-mono text-2xl tracking-[0.6em] text-white outline-none transition focus:ring-4", bad ? "sv-shake border-rose-400 ring-rose-500/30" : "border-white/15 focus:border-indigo-400 focus:ring-indigo-500/30")} placeholder="••••" />
        {bad && <p className="mt-2 text-sm text-rose-400">Incorrect PIN, try again</p>}
        <button type="submit" disabled={pin.length < 4} className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500 disabled:opacity-40">Unlock Admin</button>
        <p className="mt-3 text-xs text-slate-500">Demo PIN: 1234</p>
        </>)}
        <button type="button" onClick={onBack} className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-400 transition hover:text-white"><ArrowLeft className="h-3.5 w-3.5" />Back to store</button>
      </form>
    </div>
  );
}
