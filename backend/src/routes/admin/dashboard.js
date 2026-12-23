import express from "express";
import { and, count, desc, eq, gt, gte, lte, sql, sum } from "drizzle-orm";
import { entitlements, orders, plans, users } from "../../db/schema.js";
import { can, requirePermission } from "../../middleware/auth.js";
import { maskEmail } from "../../lib/pii.js";

export function dashboardRoutes({ db }) {
  const router = express.Router();
  router.use(requirePermission("dashboard.view"));

  router.get("/", async (req, res) => {
    const money = can(req.user, "analytics.view");
    const pii = can(req.user, "students.pii");
    const now = new Date();
    const days30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const days7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const student = eq(users.role, "student");

    const [
      [{ students }],
      [{ newStudents }],
      [{ paidStudents }],
      [{ revenue30 }],
      [{ revenueAll }],
      byTrack,
      signupSeries,
      revenueSeries,
      recentOrders,
      planMix,
    ] = await Promise.all([
      db.select({ students: count() }).from(users).where(student),
      db.select({ newStudents: count() }).from(users).where(and(student, gte(users.createdAt, days7))),
      db
        .select({ paidStudents: sql`count(distinct ${entitlements.userId})`.mapWith(Number) })
        .from(entitlements)
        .where(and(eq(entitlements.status, "active"), lte(entitlements.startsAt, now), gt(entitlements.endsAt, now))),
      db.select({ revenue30: sum(orders.amount).mapWith(Number) }).from(orders).where(and(eq(orders.status, "paid"), gte(orders.paidAt, days30))),
      db.select({ revenueAll: sum(orders.amount).mapWith(Number) }).from(orders).where(eq(orders.status, "paid")),
      db.select({ track: users.track, bdsYear: users.bdsYear, n: count() }).from(users).where(student).groupBy(users.track, users.bdsYear),
      db.execute(sql`
        SELECT to_char(d, 'YYYY-MM-DD') AS day, count(u.id)::int AS value
        FROM generate_series(current_date - 29, current_date, interval '1 day') d
        LEFT JOIN ${users} u ON u.role = 'student' AND u.created_at::date = d::date
        GROUP BY d ORDER BY d`),
      db.execute(sql`
        SELECT to_char(d, 'YYYY-MM-DD') AS day, coalesce(sum(o.amount), 0)::int AS value
        FROM generate_series(current_date - 29, current_date, interval '1 day') d
        LEFT JOIN ${orders} o ON o.status = 'paid' AND o.paid_at::date = d::date
        GROUP BY d ORDER BY d`),
      db
        .select({ order: orders, user: { name: users.name, email: users.email }, plan: { name: plans.name } })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .innerJoin(plans, eq(plans.id, orders.planId))
        .orderBy(desc(orders.createdAt))
        .limit(8),
      db
        .select({ plan: plans.name, n: count() })
        .from(entitlements)
        .innerJoin(plans, eq(plans.id, entitlements.planId))
        .where(and(eq(entitlements.status, "active"), gt(entitlements.endsAt, now)))
        .groupBy(plans.name),
    ]);

    res.json({
      kpis: {
        students,
        newStudents7d: newStudents,
        paidStudents,
        conversionPct: students ? Math.round((paidStudents / students) * 1000) / 10 : 0,
        revenue30d: money ? (revenue30 ?? 0) : null,
        revenueTotal: money ? (revenueAll ?? 0) : null,
      },
      byTrack: byTrack.map((r) => ({
        label: r.track === "mds" ? "NEET MDS / NExT" : r.track === "bds" ? `BDS year ${r.bdsYear}` : "Not set",
        value: r.n,
      })),
      signups: signupSeries.rows,
      revenue: money ? revenueSeries.rows : null,
      planMix: planMix.map((r) => ({ label: r.plan, value: r.n })),
      canSeeRevenue: money,
      recentOrders: (money || can(req.user, "orders.view") ? recentOrders : []).map(({ order, user, plan }) => ({
        id: order.id,
        student: user.name,
        email: pii ? user.email : maskEmail(user.email),
        plan: plan.name,
        amount: order.amount,
        status: order.status,
        createdAt: order.createdAt,
      })),
    });
  });

  return router;
}
