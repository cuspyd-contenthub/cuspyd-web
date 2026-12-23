import { and, desc, eq, gt } from "drizzle-orm";
import { entitlements, orders, plans, users } from "../db/schema.js";
import { templates } from "../lib/email.js";
import { formatINR } from "../lib/money.js";

const DAY = 24 * 60 * 60 * 1000;

/** Access length per billing period. One month = 30 days, one year = 365 days. */
export const periodMs = (billing) => (billing === "annual" ? 365 : 30) * DAY;

/**
 * New access starts when the student's current access to the same plan (and
 * year, for own-year plans) ends, so renewing early never loses days.
 */
async function nextStart(tx, { userId, planId, bdsYear }) {
  const now = new Date();
  const conds = [
    eq(entitlements.userId, userId),
    eq(entitlements.planId, planId),
    eq(entitlements.status, "active"),
    gt(entitlements.endsAt, now),
  ];
  if (bdsYear != null) conds.push(eq(entitlements.bdsYear, bdsYear));
  const [latest] = await tx
    .select({ endsAt: entitlements.endsAt })
    .from(entitlements)
    .where(and(...conds))
    .orderBy(desc(entitlements.endsAt))
    .limit(1);
  return latest ? latest.endsAt : now;
}

/**
 * Marks an order paid and grants access. Idempotent: the browser callback and
 * the Razorpay webhook may both call it; only the first does anything.
 * Returns { fulfilled: boolean, entitlement? }.
 */
export async function fulfillOrder(db, { orderId, razorpayPaymentId = null }, { mailer } = {}) {
  const result = await db.transaction(async (tx) => {
    // Row lock so concurrent callers serialise on this order.
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) throw new Error(`Order ${orderId} not found`);
    if (order.status === "paid") return { fulfilled: false, order };
    if (order.status === "refunded") return { fulfilled: false, order };

    const startsAt = await nextStart(tx, order);
    const endsAt = new Date(startsAt.getTime() + periodMs(order.billing));
    const [paid] = await tx
      .update(orders)
      .set({ status: "paid", paidAt: new Date(), razorpayPaymentId: razorpayPaymentId ?? order.razorpayPaymentId, failureReason: null })
      .where(eq(orders.id, order.id))
      .returning();
    const [entitlement] = await tx
      .insert(entitlements)
      .values({
        userId: order.userId,
        planId: order.planId,
        orderId: order.id,
        source: "payment",
        bdsYear: order.bdsYear,
        startsAt,
        endsAt,
      })
      .returning();
    return { fulfilled: true, order: paid, entitlement };
  });

  if (result.fulfilled && mailer) {
    const [row] = await db
      .select({ user: users, plan: plans })
      .from(users)
      .innerJoin(plans, eq(plans.id, result.order.planId))
      .where(eq(users.id, result.order.userId));
    mailer
      .send(
        row.user.email,
        templates.paymentReceipt({
          name: row.user.name,
          planName: row.plan.name,
          amount: formatINR(result.order.amount),
          endsAt: result.entitlement.endsAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
        }),
      )
      .catch((err) => console.error("Receipt email failed:", err.message));
  }
  return result;
}

export async function markOrderFailed(db, orderId, reason) {
  await db
    .update(orders)
    .set({ status: "failed", failureReason: reason?.slice(0, 300) ?? null })
    .where(and(eq(orders.id, orderId), eq(orders.status, "created")));
}

/** Refund: mark the order refunded and revoke the access it granted. */
export async function refundOrder(db, orderId) {
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ status: "refunded" }).where(eq(orders.id, orderId));
    await tx.update(entitlements).set({ status: "revoked" }).where(eq(entitlements.orderId, orderId));
  });
}
