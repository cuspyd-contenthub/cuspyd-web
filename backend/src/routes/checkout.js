import express from "express";
import { rateLimit } from "express-rate-limit";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { orders, plans } from "../db/schema.js";
import { HttpError, badRequest, notFound, parse, uuidParam } from "../lib/http.js";
import { requireUser } from "../middleware/auth.js";
import { fulfillOrder, markOrderFailed, refundOrder } from "../services/commerce.js";
import { publicPlan } from "./serialize.js";

export function checkoutRoutes({ db, razorpay, mailer, simulated }) {
  const router = express.Router();
  router.use(requireUser);

  const ownOrder = async (userId, orderId) => {
    const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.userId, userId)));
    if (!order) throw notFound("Order not found");
    return order;
  };

  const orderLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => `checkout:${req.user.id}`,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many checkout attempts. Please try again in a while." },
  });

  router.post("/orders", orderLimiter, async (req, res) => {
    const input = parse(z.object({ plan: z.string().min(1), billing: z.enum(["monthly", "annual"]) }), req.body);
    const [plan] = await db.select().from(plans).where(and(eq(plans.slug, input.plan), eq(plans.active, true)));
    if (!plan) throw notFound("That plan isn't available");

    const user = req.user;
    let bdsYear = null;
    if (plan.bdsCoverage === "own_year") {
      if (user.track !== "bds" || !user.bdsYear) {
        throw badRequest(`${plan.name} covers one BDS year. Choose a plan for your track.`);
      }
      bdsYear = user.bdsYear;
    }

    // The amount always comes from the database, never from the browser.
    const amount = input.billing === "annual" ? plan.priceAnnual : plan.priceMonthly;
    const [order] = await db
      .insert(orders)
      .values({ userId: user.id, planId: plan.id, billing: input.billing, amount, bdsYear })
      .returning();

    const response = {
      orderId: order.id,
      amount,
      currency: "INR",
      plan: publicPlan(plan),
      billing: input.billing,
      prefill: { name: user.name, email: user.email, contact: user.phone ?? "" },
    };

    if (simulated()) {
      return res.status(201).json({ ...response, mode: "simulated" });
    }
    if (!razorpay.enabled) throw new HttpError(503, "Payments are not configured");

    const rzpOrder = await razorpay.createOrder({
      amount,
      receipt: order.id.slice(0, 40),
      notes: { orderId: order.id, userId: user.id, plan: plan.slug, billing: input.billing },
    });
    await db.update(orders).set({ razorpayOrderId: rzpOrder.id }).where(eq(orders.id, order.id));
    res.status(201).json({ ...response, mode: "razorpay", keyId: razorpay.keyId, razorpayOrderId: rzpOrder.id });
  });

  // Browser callback after Razorpay Checkout succeeds.
  router.post("/verify", async (req, res) => {
    const input = parse(
      z.object({
        orderId: uuidParam,
        razorpay_order_id: z.string(),
        razorpay_payment_id: z.string(),
        razorpay_signature: z.string(),
      }),
      req.body,
    );
    const order = await ownOrder(req.user.id, input.orderId);
    if (order.razorpayOrderId !== input.razorpay_order_id) throw badRequest("Order mismatch");
    const ok = razorpay.verifyPayment({
      orderId: input.razorpay_order_id,
      paymentId: input.razorpay_payment_id,
      signature: input.razorpay_signature,
    });
    if (!ok) throw badRequest("We couldn't verify this payment. If money was taken, it will be confirmed shortly.");
    const result = await fulfillOrder(db, { orderId: order.id, razorpayPaymentId: input.razorpay_payment_id }, { mailer });
    res.json({ status: "paid", endsAt: result.entitlement?.endsAt ?? null });
  });

  // Payment cancelled or failed inside Checkout.
  router.post("/orders/:id/failed", async (req, res) => {
    const order = await ownOrder(req.user.id, parse(uuidParam, req.params.id));
    const { reason } = parse(z.object({ reason: z.string().max(300).optional() }), req.body ?? {});
    await markOrderFailed(db, order.id, reason ?? "Cancelled at checkout");
    res.status(204).end();
  });

  router.get("/orders/:id", async (req, res) => {
    const order = await ownOrder(req.user.id, parse(uuidParam, req.params.id));
    res.json({ id: order.id, status: order.status, amount: order.amount, paidAt: order.paidAt });
  });

  // Development only: stands in for Razorpay when no keys are configured.
  router.post("/orders/:id/simulate", async (req, res) => {
    if (!simulated()) throw notFound();
    const order = await ownOrder(req.user.id, parse(uuidParam, req.params.id));
    const { outcome } = parse(z.object({ outcome: z.enum(["success", "failure"]) }), req.body);
    if (outcome === "failure") {
      await markOrderFailed(db, order.id, "Simulated failure");
      return res.json({ status: "failed" });
    }
    const result = await fulfillOrder(db, { orderId: order.id, razorpayPaymentId: `sim_${Date.now()}` }, { mailer });
    res.json({ status: "paid", endsAt: result.entitlement?.endsAt ?? null });
  });

  return router;
}

/** Razorpay webhook. Mounted with a raw body parser so the signature can be checked. */
export function razorpayWebhook({ db, razorpay, mailer }) {
  return async (req, res) => {
    const signature = req.get("x-razorpay-signature");
    if (!razorpay.verifyWebhook(req.body, signature)) return res.status(400).json({ error: "Invalid signature" });

    const event = JSON.parse(req.body.toString("utf8"));
    const payment = event.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id ?? event.payload?.order?.entity?.id;
    if (!rzpOrderId) return res.json({ ignored: true });

    const [order] = await db.select().from(orders).where(eq(orders.razorpayOrderId, rzpOrderId));
    if (!order) return res.json({ ignored: true });

    switch (event.event) {
      case "payment.captured":
      case "order.paid":
        await fulfillOrder(db, { orderId: order.id, razorpayPaymentId: payment?.id }, { mailer });
        break;
      case "payment.failed":
        await markOrderFailed(db, order.id, payment?.error_description ?? "Payment failed");
        break;
      case "refund.processed": {
        // Only a full refund revokes access; partial refunds are logged for a human to review.
        const refund = event.payload?.refund?.entity;
        const full = !refund || !payment?.amount || refund.amount >= payment.amount;
        if (order.status === "paid" && full) await refundOrder(db, order.id);
        else if (!full) console.warn(`Partial refund on order ${order.id}: ${refund.amount} of ${payment.amount} paise — access kept`);
        break;
      }
      default:
        break;
    }
    res.json({ ok: true });
  };
}
