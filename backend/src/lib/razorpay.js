import Razorpay from "razorpay";
import { hmac, safeEqual } from "./crypto.js";

export function createRazorpay({ keyId, keySecret, webhookSecret }) {
  const client = keyId && keySecret ? new Razorpay({ key_id: keyId, key_secret: keySecret }) : null;
  return {
    enabled: Boolean(client),
    keyId,
    createOrder: ({ amount, receipt, notes }) => client.orders.create({ amount, currency: "INR", receipt, notes }),
    /** Signature sent to the browser after Checkout succeeds. */
    verifyPayment: ({ orderId, paymentId, signature }) =>
      safeEqual(hmac(keySecret, `${orderId}|${paymentId}`), signature),
    /** Signature on webhook deliveries; must be computed over the raw body. */
    verifyWebhook: (rawBody, signature) =>
      Boolean(webhookSecret && signature) && safeEqual(hmac(webhookSecret, rawBody), signature),
  };
}
