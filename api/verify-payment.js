// POST /api/verify-payment
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature } — sent by Razorpay Checkout's handler.
// Verifies the signature with the KEY SECRET, confirms the payment with Razorpay, then marks the order Paid.
import { send, readJson, missingEnv, hmacHex, safeEqual, razorpay, markPaid, config } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const missing = missingEnv(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]);
  if (missing.length) return send(res, 500, { error: `Server is not configured. Missing: ${missing.join(", ")}` });

  try {
    const b = await readJson(req);
    const orderId = String(b.razorpay_order_id || ""), paymentId = String(b.razorpay_payment_id || ""), sig = String(b.razorpay_signature || "");
    if (!orderId || !paymentId || !sig) return send(res, 400, { error: "Missing payment details." });

    const expected = hmacHex(config.keySecret(), `${orderId}|${paymentId}`);
    if (!safeEqual(expected, sig)) return send(res, 400, { error: "Payment signature is invalid." });

    // Double-check with Razorpay (also gives us the method used).
    let payment = await razorpay("GET", `/payments/${encodeURIComponent(paymentId)}?expand[]=card`);
    if (payment.order_id !== orderId) return send(res, 400, { error: "Payment does not belong to this order." });
    if (payment.status === "authorized") {
      payment = await razorpay("POST", `/payments/${encodeURIComponent(paymentId)}/capture`, { amount: payment.amount, currency: payment.currency });
    }
    if (payment.status !== "captured") return send(res, 402, { error: `Payment is ${payment.status}.` });

    const order = await markPaid(orderId, payment);
    return send(res, 200, { order });
  } catch (e) {
    console.error("verify-payment", e);
    return send(res, e.status || 500, { error: e.status ? e.message : "Could not verify the payment. If money was deducted, it will be confirmed automatically." });
  }
}
