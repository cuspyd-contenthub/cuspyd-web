import express from "express";
import { rateLimit } from "express-rate-limit";
import { and, eq, gt, lte } from "drizzle-orm";
import { auditLogs, entitlements, leads, orders, plans, users } from "../../db/schema.js";
import { audit } from "../../lib/audit.js";
import { notFound, parse } from "../../lib/http.js";
import { maskEmail, maskPhone } from "../../lib/pii.js";
import { can, requirePermission, requireRecentReauth } from "../../middleware/auth.js";
import {
  auditFilterSchema,
  auditQuery,
  leadFilterSchema,
  leadQuery,
  orderFilterSchema,
  orderQuery,
  studentFilterSchema,
  studentQuery,
} from "./filters.js";

const MAX_ROWS = 50_000;

/** One CSV cell: quoted, with formula-looking values neutralised (CSV injection). */
const cell = (v) => {
  const s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  return `"${(/^\s*[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const toCsv = (header, rows) => [header.map(cell).join(","), ...rows.map((r) => r.map(cell).join(","))].join("\r\n");
const rupees = (paise) => (paise / 100).toFixed(2);

/**
 * Each dataset: the permission it needs, its filters, and how to load rows.
 * `pii` = whether to show full emails/phones (needs students.pii as well).
 */
const DATASETS = {
  students: {
    permission: "students.export",
    schema: studentFilterSchema,
    async load(db, f, pii) {
      const { where, orderBy } = studentQuery(f);
      const rows = await db.select().from(users).where(where).orderBy(...orderBy).limit(MAX_ROWS);
      const now = new Date();
      const ents = rows.length
        ? await db
            .select({ userId: entitlements.userId, plan: plans.name, endsAt: entitlements.endsAt })
            .from(entitlements)
            .innerJoin(plans, eq(plans.id, entitlements.planId))
            .where(and(eq(entitlements.status, "active"), lte(entitlements.startsAt, now), gt(entitlements.endsAt, now)))
        : [];
      const byUser = Map.groupBy ? Map.groupBy(ents, (e) => e.userId) : new Map();
      return [
        ["id", "name", "email", "phone", "track", "bds_year", "status", "active_plans", "plan_ends", "joined", "last_login"],
        rows.map((u) => {
          const p = byUser.get(u.id) ?? [];
          return [
            u.id,
            u.name,
            pii ? u.email : maskEmail(u.email),
            pii ? u.phone : maskPhone(u.phone),
            u.track,
            u.bdsYear,
            u.status,
            p.map((x) => x.plan).join("; "),
            p.map((x) => x.endsAt.toISOString().slice(0, 10)).join("; "),
            u.createdAt,
            u.lastLoginAt,
          ];
        }),
      ];
    },
  },
  orders: {
    permission: "orders.export",
    schema: orderFilterSchema,
    async load(db, f, pii) {
      const { where, orderBy } = orderQuery(f);
      const rows = await db
        .select({ order: orders, user: users, plan: plans })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .innerJoin(plans, eq(plans.id, orders.planId))
        .where(where)
        .orderBy(...orderBy)
        .limit(MAX_ROWS);
      return [
        ["order_id", "created", "paid_at", "status", "plan", "billing", "amount_inr", "student", "email", "track", "bds_year", "razorpay_order_id", "razorpay_payment_id"],
        rows.map(({ order: o, user: u, plan: p }) => [
          o.id,
          o.createdAt,
          o.paidAt,
          o.status,
          p.name,
          o.billing,
          rupees(o.amount),
          u.name,
          pii ? u.email : maskEmail(u.email),
          u.track,
          u.bdsYear,
          o.razorpayOrderId,
          o.razorpayPaymentId,
        ]),
      ];
    },
  },
  leads: {
    permission: "leads.export",
    schema: leadFilterSchema,
    async load(db, f, pii) {
      const { where, orderBy } = leadQuery(f);
      const rows = await db.select().from(leads).where(where).orderBy(...orderBy).limit(MAX_ROWS);
      return [
        ["id", "received", "name", "email", "phone", "interest", "plan"],
        rows.map((l) => [l.id, l.createdAt, l.name, pii ? l.email : maskEmail(l.email), pii ? l.phone : maskPhone(l.phone), l.interest, l.plan]),
      ];
    },
  },
  audit: {
    permission: "audit.export",
    schema: auditFilterSchema,
    async load(db, f) {
      const { where, orderBy } = auditQuery(f);
      const rows = await db
        .select({ log: auditLogs, actor: { name: users.name, email: users.email } })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .where(where)
        .orderBy(...orderBy)
        .limit(MAX_ROWS);
      return [
        ["when", "actor", "actor_email", "action", "entity", "entity_id", "before", "after"],
        rows.map(({ log, actor }) => [log.createdAt, actor?.name, actor?.email, log.action, log.entity, log.entityId, JSON.stringify(log.before), JSON.stringify(log.after)]),
      ];
    },
  },
};

export function exportRoutes({ db }) {
  const router = express.Router();

  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => `export:${req.user.id}`,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Export limit reached (10 per hour). Try again later." },
  });

  // GET /api/admin/exports/students.csv?track=bds&bdsYear=2,3 …
  router.get("/:dataset.csv", (req, res, next) => {
    const dataset = DATASETS[req.params.dataset];
    if (!dataset) return next(notFound("Unknown export"));
    requirePermission(dataset.permission)(req, res, (err) => {
      if (err) return next(err);
      requireRecentReauth(15)(req, res, (err2) => (err2 ? next(err2) : limiter(req, res, next)));
    });
  }, async (req, res) => {
    const name = req.params.dataset;
    const dataset = DATASETS[name];
    const filters = parse(dataset.schema, req.query);
    const pii = can(req.user, "students.pii");
    const [header, rows] = await dataset.load(db, filters, pii);
    await audit(db, req.user, "data.export", "export", name, {
      after: { dataset: name, rows: rows.length, piiIncluded: pii && name !== "audit", filters: req.query },
    });
    const stamp = new Date().toISOString().slice(0, 10);
    res.set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cuspyd-${name}-${stamp}.csv"`,
      "Cache-Control": "no-store",
      "X-Row-Count": String(rows.length),
      "X-Row-Limit-Reached": rows.length >= MAX_ROWS ? "1" : "0",
    });
    // BOM so Excel opens UTF-8 (₹, names) correctly.
    res.send(`\uFEFF${toCsv(header, rows)}`);
  });

  return router;
}
