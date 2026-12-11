// POST /api/razorpay-webhook
// Add this URL in Razorpay Dashboard → Settings → Webhooks, with events
// "payment.captured" and "order.paid", and the same secret as RAZORPAY_WEBHOOK_SECRET.
// It confirms payments even if the shopper closed the browser before /api/verify-payment ran.
import { send, readRaw, missingEnv, hmacHex, safeEqual, markPaid, config } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const missing = missingEnv(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RAZORPAY_WEBHOOK_SECRET"]);
  if (missing.length) return send(res, 500, { error: `Server is not configured. Missing: ${missing.join(", ")}` });

  try {
    const raw = await readRaw(req); // the signature is over the exact raw body
    const sig = req.headers["x-razorpay-signature"];
    if (!safeEqual(hmacHex(config.webhookSecret(), raw), sig)) return send(res, 400, { error: "Invalid signature" });

    const evt = JSON.parse(raw);
    const payment = evt?.payload?.payment?.entity;
    if ((evt.event === "payment.captured" || evt.event === "order.paid") && payment?.order_id) {
      try { await markPaid(payment.order_id, payment); }
      catch (e) { if (e.status !== 404) throw e; } // order created outside this store: ignore
    }
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error("razorpay-webhook", e);
    return send(res, 500, { error: "Webhook failed" });
  }
}
