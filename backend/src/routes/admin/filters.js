import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { auditLogs, entitlements, leads, orders, plans, users } from "../../db/schema.js";
import { likeTerm } from "./util.js";

const csv = (schema) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").map((x) => x.trim()).filter(Boolean) : []))
    .pipe(z.array(schema));
const day = z.coerce.date().optional();
const endOfDay = (d) => (d ? new Date(new Date(d).setHours(23, 59, 59, 999)) : undefined);

// ------------------------------------------------------------- students

export const studentFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  track: z.enum(["bds", "mds"]).optional(),
  bdsYear: csv(z.coerce.number().int().min(1).max(4)),
  status: z.enum(["active", "suspended"]).optional(),
  paid: z.enum(["yes", "no"]).optional(),
  plan: z.string().max(80).optional(),
  joinedFrom: day,
  joinedTo: day,
  activity: z.enum(["7d", "30d", "inactive30", "never"]).optional(),
  sort: z.enum(["joined", "name", "lastLogin"]).default("joined"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

/** WHERE + ORDER BY for the students list and export. */
export function studentQuery(f) {
  const now = new Date();
  const activeEnt = and(eq(entitlements.status, "active"), lte(entitlements.startsAt, now), gt(entitlements.endsAt, now));
  const conds = [eq(users.role, "student")];
  if (f.q) conds.push(or(ilike(users.name, likeTerm(f.q)), ilike(users.email, likeTerm(f.q)), ilike(users.phone, likeTerm(f.q))));
  if (f.track) conds.push(eq(users.track, f.track));
  if (f.bdsYear.length) conds.push(inArray(users.bdsYear, f.bdsYear));
  if (f.status) conds.push(eq(users.status, f.status));
  if (f.paid === "yes") conds.push(sql`EXISTS (SELECT 1 FROM ${entitlements} WHERE ${entitlements.userId} = ${users.id} AND ${activeEnt})`);
  if (f.paid === "no") conds.push(sql`NOT EXISTS (SELECT 1 FROM ${entitlements} WHERE ${entitlements.userId} = ${users.id} AND ${activeEnt})`);
  if (f.plan)
    conds.push(sql`EXISTS (SELECT 1 FROM ${entitlements} JOIN ${plans} ON ${plans.id} = ${entitlements.planId}
      WHERE ${entitlements.userId} = ${users.id} AND ${activeEnt} AND ${plans.slug} = ${f.plan})`);
  if (f.joinedFrom) conds.push(gte(users.createdAt, f.joinedFrom));
  if (f.joinedTo) conds.push(lte(users.createdAt, endOfDay(f.joinedTo)));
  const daysAgo = (n) => new Date(Date.now() - n * 86_400_000);
  if (f.activity === "7d") conds.push(gte(users.lastLoginAt, daysAgo(7)));
  if (f.activity === "30d") conds.push(gte(users.lastLoginAt, daysAgo(30)));
  if (f.activity === "inactive30") conds.push(lt(users.lastLoginAt, daysAgo(30)));
  if (f.activity === "never") conds.push(isNull(users.lastLoginAt));

  const column = { joined: users.createdAt, name: users.name, lastLogin: users.lastLoginAt }[f.sort];
  const order = f.dir === "asc" ? asc(column) : sql`${column} DESC NULLS LAST`;
  return { where: and(...conds), orderBy: [order, desc(users.id)] };
}

// ------------------------------------------------------------- orders

export const orderFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: csv(z.enum(["created", "paid", "failed", "refunded"])),
  plan: z.string().max(80).optional(),
  billing: z.enum(["monthly", "annual"]).optional(),
  track: z.enum(["bds", "mds"]).optional(),
  bdsYear: csv(z.coerce.number().int().min(1).max(4)),
  from: day,
  to: day,
  minAmount: z.coerce.number().int().min(0).optional(), // rupees
  maxAmount: z.coerce.number().int().min(0).optional(),
  sort: z.enum(["created", "amount"]).default("created"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

export function orderQuery(f) {
  const conds = [];
  if (f.status.length) conds.push(inArray(orders.status, f.status));
  if (f.plan) conds.push(eq(plans.slug, f.plan));
  if (f.billing) conds.push(eq(orders.billing, f.billing));
  if (f.track) conds.push(eq(users.track, f.track));
  if (f.bdsYear.length) conds.push(inArray(users.bdsYear, f.bdsYear));
  if (f.from) conds.push(gte(orders.createdAt, f.from));
  if (f.to) conds.push(lte(orders.createdAt, endOfDay(f.to)));
  if (f.minAmount !== undefined) conds.push(gte(orders.amount, f.minAmount * 100));
  if (f.maxAmount !== undefined) conds.push(lte(orders.amount, f.maxAmount * 100));
  if (f.q) {
    const t = likeTerm(f.q);
    conds.push(or(ilike(users.name, t), ilike(users.email, t), ilike(orders.razorpayPaymentId, t), ilike(orders.razorpayOrderId, t)));
  }
  const column = f.sort === "amount" ? orders.amount : orders.createdAt;
  return { where: conds.length ? and(...conds) : undefined, orderBy: [f.dir === "asc" ? asc(column) : desc(column), desc(orders.id)] };
}

// ------------------------------------------------------------- leads

export const LEAD_INTEREST_VALUES = ["1st year BDS", "2nd year BDS", "3rd year BDS", "Final year BDS", "NEET MDS / NExT", "Hands-on program", "newsletter"];

export const leadFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  interest: csv(z.enum(LEAD_INTEREST_VALUES)),
  from: day,
  to: day,
});

export function leadQuery(f) {
  const conds = [];
  if (f.interest.length) conds.push(inArray(leads.interest, f.interest));
  if (f.q) conds.push(or(ilike(leads.name, likeTerm(f.q)), ilike(leads.email, likeTerm(f.q)), ilike(leads.phone, likeTerm(f.q))));
  if (f.from) conds.push(gte(leads.createdAt, f.from));
  if (f.to) conds.push(lte(leads.createdAt, endOfDay(f.to)));
  return { where: conds.length ? and(...conds) : undefined, orderBy: [desc(leads.createdAt)] };
}

// ------------------------------------------------------------- audit

export const auditFilterSchema = z.object({
  entity: z.string().max(40).optional(),
  action: z.string().max(60).optional(),
  actor: z.uuid().optional(),
  from: day,
  to: day,
});

export function auditQuery(f) {
  const conds = [];
  if (f.entity) conds.push(eq(auditLogs.entity, f.entity));
  if (f.action) conds.push(ilike(auditLogs.action, likeTerm(f.action)));
  if (f.actor) conds.push(eq(auditLogs.actorId, f.actor));
  if (f.from) conds.push(gte(auditLogs.createdAt, f.from));
  if (f.to) conds.push(lte(auditLogs.createdAt, endOfDay(f.to)));
  return { where: conds.length ? and(...conds) : undefined, orderBy: [desc(auditLogs.createdAt)] };
}
