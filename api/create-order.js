// POST /api/create-order
// Body: { productId, qty, customer: {name,email,country,mobile,street,city,region,postal},
//         corporate: {company,taxId} | null, displayCurrency }
// Prices, tax, corporate discount and the charge currency are all computed HERE from the
// database — never trusted from the browser.
import {
  db, send, readJson, missingEnv, calc, toCharge, r2, chargeCurrencyFor, cleanCustomer,
  DEFAULT_SETTINGS, newOrderId, razorpay, config,
} from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const missing = missingEnv(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]);
  if (missing.length) return send(res, 500, { error: `Server is not configured. Missing: ${missing.join(", ")}` });

  try {
    const b = await readJson(req);
    const qty = Math.round(Number(b.qty));
    if (!(qty >= 1 && qty <= 500)) return send(res, 400, { error: "Quantity must be between 1 and 500." });

    const { customer, errors } = cleanCustomer(b.customer);
    if (errors.length) return send(res, 400, { error: `Please check: ${errors.join(", ")}` });

    const { data: prow, error: pErr } = await db().from("products").select("id,data").eq("id", String(b.productId || "")).maybeSingle();
    if (pErr) throw pErr;
    if (!prow) return send(res, 404, { error: "Product not found." });
    const p = { ...prow.data, id: prow.id };
    if (!p.inStock) return send(res, 409, { error: "This product is out of stock." });
    const price = Number(p.price);
    if (!(price > 0)) return send(res, 409, { error: "This product has no valid price." });

    const { data: srow, error: sErr } = await db().from("settings").select("data").eq("id", 1).maybeSingle();
    if (sErr) throw sErr;
    const s = { ...DEFAULT_SETTINGS, ...(srow?.data || {}) };
    const rates = { ...DEFAULT_SETTINGS.rates, ...(s.rates || {}) };
    const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

    const taxRate = num(s.taxes?.[customer.country], 0);
    const corpCfg = { discount: num(s.corp?.discount, 15), minQty: Math.max(1, Math.round(num(s.corp?.minQty, 5))) };
    const company = String(b.corporate?.company || "").trim().slice(0, 120);
    const corporate = company.length >= 2 ? { company, taxId: String(b.corporate?.taxId || "").trim().toUpperCase().slice(0, 20) } : null;
    const discountRate = corporate && qty >= corpCfg.minQty ? Math.min(90, Math.max(0, corpCfg.discount)) : 0;

    const usd = calc(price, qty, taxRate, discountRate);
    const displayCurrency = rates[b.displayCurrency] ? b.displayCurrency : "USD";
    const currency = chargeCurrencyFor(customer.country, displayCurrency, s.pay?.chargeCurrencies);
    const rate = num(rates[currency], 0);
    if (!(rate > 0)) return send(res, 500, { error: `No exchange rate set for ${currency}.` });
    const amt = currency === "USD" ? usd : toCharge(usd, rate);
    if (!(amt.total > 0)) return send(res, 400, { error: "Order total must be greater than zero." });

    const id = newOrderId("SV");
    const rz = await razorpay("POST", "/orders", {
      amount: Math.round(amt.total * 100), currency, receipt: id,
      notes: { order_id: id, product: p.name, qty: String(qty), country: customer.country },
    });

    const order = {
      id, createdAt: new Date().toISOString(), customer, corporate,
      productId: p.id, productName: p.name, brand: p.brand, validity: p.validity, devices: p.devices,
      unitPrice: currency === "USD" ? price : r2(price * rate), qty,
      ...amt, taxRate, discountRate, currency, usdTotal: usd.total,
      displayCurrency, displayRate: num(rates[displayCurrency], 1) / rate,
      method: "", methodDetail: "", status: "Pending", paymentId: "", razorpayOrderId: rz.id,
    };
    const { error: insErr } = await db().from("orders").insert({
      id, status: "Pending", razorpay_order_id: rz.id, total: amt.total, currency, data: order,
    });
    if (insErr) throw insErr;

    return send(res, 200, {
      orderId: id, razorpayOrderId: rz.id, amount: rz.amount, currency: rz.currency, keyId: config.keyId(),
      total: amt.total, international: customer.country !== "IN",
    });
  } catch (e) {
    console.error("create-order", e);
    return send(res, e.status || 500, { error: e.status ? e.message : "Could not start the payment. Please try again." });
  }
}
