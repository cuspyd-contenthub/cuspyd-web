import express from "express";
import { asc, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { entitlements, leads, orders, plans, users } from "../../db/schema.js";
import { audit } from "../../lib/audit.js";
import { badRequest, conflict, idParam, notFound, parse, patchOf, uuidParam } from "../../lib/http.js";
import { can, requirePermission } from "../../middleware/auth.js";
import { maskEmail, maskPhone } from "../../lib/pii.js";

/** Contact details only for roles with students.pii. */
const contact = (req, person) =>
  can(req.user, "students.pii") ? person : { ...person, email: maskEmail(person.email), phone: maskPhone(person.phone), piiMasked: true };
import { leadFilterSchema, leadQuery, orderFilterSchema, orderQuery } from "./filters.js";
import { refundOrder } from "../../services/commerce.js";
import { pageOf, pageQuery } from "./util.js";

const LESSON_TYPES = ["video", "notes", "mcq_set", "flashcards", "test"];

const planInput = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes"),
  name: z.string().trim().min(1).max(120),
  blurb: z.string().trim().max(300).default(""),
  bdsCoverage: z.enum(["none", "own_year", "all"]),
  coversMds: z.boolean(),
  unlocks: z.array(z.enum(LESSON_TYPES)).min(1, "Unlock at least one lesson type"),
  features: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
  priceMonthly: z.number().int().min(100, "Minimum ₹1"),
  priceAnnual: z.number().int().min(100, "Minimum ₹1"),
  popular: z.boolean().default(false),
  active: z.boolean().default(true),
  sort: z.number().int().default(0),
});

export function planAdminRoutes({ db }) {
  const router = express.Router();
  router.use((req, res, next) => requirePermission(req.method === "GET" ? "plans.view" : "plans.edit")(req, res, next));

  router.get("/", async (_req, res) => {
    const rows = await db.select().from(plans).orderBy(asc(plans.sort), asc(plans.id));
    const sold = await db.select({ planId: orders.planId, n: count() }).from(orders).where(eq(orders.status, "paid")).groupBy(orders.planId);
    res.json({ plans: rows.map((p) => ({ ...p, sold: sold.find((s) => s.planId === p.id)?.n ?? 0 })) });
  });

  router.post("/", async (req, res) => {
    const input = parse(planInput, req.body);
    if (input.bdsCoverage === "none" && !input.coversMds) {
      throw badRequest("A plan must cover BDS, MDS or both", { fields: { bdsCoverage: ["A plan must cover BDS, MDS or both"] } });
    }
    const [exists] = await db.select({ id: plans.id }).from(plans).where(eq(plans.slug, input.slug));
    if (exists) throw conflict("That plan slug is already used");
    const [plan] = await db.insert(plans).values(input).returning();
    await audit(db, req.user, "plan.create", "plan", plan.id, { after: plan });
    res.status(201).json({ plan });
  });

  router.patch("/:id", async (req, res) => {
    const id = parse(idParam, req.params.id);
    const [before] = await db.select().from(plans).where(eq(plans.id, id));
    if (!before) throw notFound("Plan not found");
    const input = parse(patchOf(planInput), req.body);
    const merged = { ...before, ...input };
    if (merged.bdsCoverage === "none" && !merged.coversMds) {
      throw badRequest("A plan must cover BDS, MDS or both", { fields: { bdsCoverage: ["A plan must cover BDS, MDS or both"] } });
    }
    const [plan] = await db.update(plans).set(input).where(eq(plans.id, id)).returning();
    await audit(db, req.user, "plan.update", "plan", id, { before, after: plan });
    res.json({ plan });
  });

  return router;
}

export function orderAdminRoutes({ db }) {
  const router = express.Router();
  router.use(requirePermission("orders.view"));

  router.get("/", async (req, res) => {
    const f = parse(orderFilterSchema.extend(pageQuery.shape), req.query);
    const { where, orderBy } = orderQuery(f);
    const base = () =>
      db
        .select({ order: orders, user: { id: users.id, name: users.name, email: users.email, track: users.track, bdsYear: users.bdsYear }, plan: { name: plans.name, slug: plans.slug } })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .innerJoin(plans, eq(plans.id, orders.planId))
        .where(where);
    const [rows, [{ total, amount }]] = await Promise.all([
      base().orderBy(...orderBy).limit(pageOf(f).limit).offset(pageOf(f).offset),
      db
        .select({ total: count(), amount: sql`coalesce(sum(${orders.amount}) filter (where ${orders.status} = 'paid'), 0)`.mapWith(Number) })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .innerJoin(plans, eq(plans.id, orders.planId))
        .where(where),
    ]);
    res.json({ total, paidAmount: amount, items: rows.map(({ order, user, plan }) => ({ ...order, student: contact(req, user), planName: plan.name, planSlug: plan.slug })) });
  });

  router.get("/:id", async (req, res) => {
    const id = parse(uuidParam, req.params.id);
    const [row] = await db
      .select({ order: orders, user: { id: users.id, name: users.name, email: users.email, phone: users.phone }, plan: plans })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .innerJoin(plans, eq(plans.id, orders.planId))
      .where(eq(orders.id, id));
    if (!row) throw notFound("Order not found");
    const [entitlement] = await db.select().from(entitlements).where(eq(entitlements.orderId, id));
    res.json({ order: row.order, student: contact(req, row.user), plan: row.plan, entitlement: entitlement ?? null });
  });

  // Record a refund made in the Razorpay dashboard (the webhook does this automatically when configured).
  router.post("/:id/refund", requirePermission("orders.refund"), async (req, res) => {
    const id = parse(uuidParam, req.params.id);
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    if (!order) throw notFound("Order not found");
    if (order.status !== "paid") throw badRequest("Only paid orders can be refunded");
    await refundOrder(db, id);
    await audit(db, req.user, "order.refund", "order", id, { before: { status: order.status }, after: { status: "refunded" } });
    res.status(204).end();
  });

  return router;
}

export function leadAdminRoutes({ db }) {
  const router = express.Router();
  router.use(requirePermission("leads.view"));

  router.get("/", async (req, res) => {
    const f = parse(leadFilterSchema.extend(pageQuery.shape), req.query);
    const { where, orderBy } = leadQuery(f);
    const [items, [{ total }]] = await Promise.all([
      db.select().from(leads).where(where).orderBy(...orderBy).limit(pageOf(f).limit).offset(pageOf(f).offset),
      db.select({ total: count() }).from(leads).where(where),
    ]);
    res.json({ total, items: items.map((lead) => contact(req, lead)) });
  });

  return router;
}
