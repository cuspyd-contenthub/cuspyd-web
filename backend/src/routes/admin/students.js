import express from "express";
import { and, count, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { entitlements, orders, plans, questionAttempts, sessions, testAttempts, users } from "../../db/schema.js";
import { audit } from "../../lib/audit.js";
import { templates } from "../../lib/email.js";
import { badRequest, conflict, notFound, parse, uuidParam } from "../../lib/http.js";
import { mobileNumber } from "../../lib/phone.js";
import { maskEmail, maskPhone } from "../../lib/pii.js";
import { can, requirePermission } from "../../middleware/auth.js";
import { publicUser } from "../serialize.js";
import { studentFilterSchema, studentQuery } from "./filters.js";
import { pageOf, pageQuery } from "./util.js";

const DAY = 24 * 60 * 60 * 1000;

/** Student fields for admin screens; email/phone masked unless the role may see personal data. */
export const adminStudent = (u, showPii) => {
  const base = { ...publicUser(u), status: u.status, lastLoginAt: u.lastLoginAt, emailVerifiedAt: u.emailVerifiedAt };
  return showPii ? base : { ...base, email: maskEmail(u.email), phone: maskPhone(u.phone), piiMasked: true };
};

async function grantPlan(db, actor, user, { plan: slug, days, bdsYear, note }) {
  const [plan] = await db.select().from(plans).where(eq(plans.slug, slug));
  if (!plan) throw notFound("Plan not found");
  const year = plan.bdsCoverage === "own_year" ? (bdsYear ?? user.bdsYear) : null;
  if (plan.bdsCoverage === "own_year" && !year) throw badRequest("Pick which BDS year this grant covers");
  const startsAt = new Date();
  const [grant] = await db
    .insert(entitlements)
    .values({
      userId: user.id,
      planId: plan.id,
      source: "admin_grant",
      bdsYear: year,
      startsAt,
      endsAt: new Date(startsAt.getTime() + days * DAY),
      grantedBy: actor.id,
      note: note ?? null,
    })
    .returning();
  await audit(db, actor, "entitlement.grant", "user", user.id, { after: { plan: plan.slug, days, bdsYear: year, note } });
  return grant;
}

const grantInput = z.object({
  plan: z.string(),
  days: z.number().int().min(1).max(3650),
  bdsYear: z.number().int().min(1).max(4).nullish(),
  note: z.string().trim().max(300).optional(),
});

export function studentAdminRoutes({ db, sessionService, mailer, config }) {
  const router = express.Router();

  router.get("/", requirePermission("students.view"), async (req, res) => {
    const f = parse(studentFilterSchema.extend(pageQuery.shape), req.query);
    const { where, orderBy } = studentQuery(f);
    const [rows, [{ total }]] = await Promise.all([
      db.select().from(users).where(where).orderBy(...orderBy).limit(pageOf(f).limit).offset(pageOf(f).offset),
      db.select({ total: count() }).from(users).where(where),
    ]);

    const now = new Date();
    const ids = rows.map((r) => r.id);
    const active = ids.length
      ? await db
          .select({ userId: entitlements.userId, plan: plans.name, endsAt: entitlements.endsAt })
          .from(entitlements)
          .innerJoin(plans, eq(plans.id, entitlements.planId))
          .where(and(inArray(entitlements.userId, ids), eq(entitlements.status, "active"), lte(entitlements.startsAt, now), gt(entitlements.endsAt, now)))
      : [];

    const showPii = can(req.user, "students.pii");
    res.json({
      total,
      items: rows.map((u) => ({
        ...adminStudent(u, showPii),
        plans: active.filter((a) => a.userId === u.id).map((a) => ({ name: a.plan, endsAt: a.endsAt })),
      })),
    });
  });

  // Create a student profile (e.g. a walk-in or offline payment). They log in with an email code.
  router.post("/", requirePermission("students.create"), async (req, res) => {
    const input = parse(
      z
        .object({
          name: z.string().trim().min(1, "Name is required").max(120),
          email: z.email("Enter a valid email").trim().toLowerCase().max(254),
          phone: mobileNumber,
          track: z.enum(["bds", "mds"]),
          bdsYear: z.number().int().min(1).max(4).nullish(),
          grant: grantInput.nullish(),
          sendWelcome: z.boolean().default(true),
        })
        .refine((v) => v.track !== "bds" || v.bdsYear, { path: ["bdsYear"], message: "Pick the BDS year" }),
      req.body,
    );
    if (input.grant && !can(req.user, "students.grant")) throw badRequest("Your role can't grant plans. Create the profile without a plan.");
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, input.email));
    if (exists) throw conflict("An account with this email already exists", { fields: { email: ["An account with this email already exists"] } });

    const [user] = await db
      .insert(users)
      .values({ name: input.name, email: input.email, phone: input.phone, track: input.track, bdsYear: input.track === "bds" ? input.bdsYear : null })
      .returning();
    await audit(db, req.user, "student.create", "user", user.id, { after: publicUser(user) });
    const grant = input.grant ? await grantPlan(db, req.user, user, input.grant) : null;
    if (input.sendWelcome) {
      mailer
        .send(user.email, templates.welcome({ name: user.name, loginUrl: `${config.appUrl}/login?email=${encodeURIComponent(user.email)}` }))
        .catch((err) => console.error("Welcome email failed:", err.message));
    }
    res.status(201).json({ student: adminStudent(user, true), entitlement: grant });
  });

  const loadStudent = async (id) => {
    const [user] = await db.select().from(users).where(and(eq(users.id, id), eq(users.role, "student")));
    if (!user) throw notFound("Student not found");
    return user;
  };

  router.get("/:id", requirePermission("students.view"), async (req, res) => {
    const user = await loadStudent(parse(uuidParam, req.params.id));
    const [ents, ords, [{ activeSessions }], [mcq], [{ tests }]] = await Promise.all([
      db
        .select({ entitlement: entitlements, plan: { name: plans.name, slug: plans.slug } })
        .from(entitlements)
        .innerJoin(plans, eq(plans.id, entitlements.planId))
        .where(eq(entitlements.userId, user.id))
        .orderBy(desc(entitlements.endsAt)),
      db
        .select({ order: orders, plan: { name: plans.name } })
        .from(orders)
        .innerJoin(plans, eq(plans.id, orders.planId))
        .where(eq(orders.userId, user.id))
        .orderBy(desc(orders.createdAt)),
      db
        .select({ activeSessions: count() })
        .from(sessions)
        .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date()))),
      db
        .select({ answered: count(), correct: sql`count(*) filter (where ${questionAttempts.correct})`.mapWith(Number) })
        .from(questionAttempts)
        .where(eq(questionAttempts.userId, user.id)),
      db.select({ tests: count() }).from(testAttempts).where(eq(testAttempts.userId, user.id)),
    ]);
    const now = new Date();
    res.json({
      student: adminStudent(user, can(req.user, "students.pii")),
      entitlements: ents.map(({ entitlement: e, plan }) => ({
        id: e.id,
        plan: plan.name,
        planSlug: plan.slug,
        source: e.source,
        bdsYear: e.bdsYear,
        startsAt: e.startsAt,
        endsAt: e.endsAt,
        status: e.status,
        note: e.note,
        current: e.status === "active" && e.startsAt <= now && e.endsAt > now,
      })),
      orders: ords.map(({ order, plan }) => ({ ...order, planName: plan.name })),
      stats: { activeSessions, mcqsAnswered: mcq.answered, mcqsCorrect: mcq.correct, testsTaken: tests },
    });
  });

  router.patch("/:id", requirePermission("students.edit"), async (req, res) => {
    const before = await loadStudent(parse(uuidParam, req.params.id));
    const input = parse(
      z
        .object({
          name: z.string().trim().min(1).max(120).optional(),
          phone: mobileNumber.optional(),
          track: z.enum(["bds", "mds"]).optional(),
          bdsYear: z.number().int().min(1).max(4).nullish(),
          status: z.enum(["active", "suspended"]).optional(),
        })
        .strict()
        .refine((v) => (v.track ?? before.track) !== "bds" || (v.bdsYear !== undefined ? v.bdsYear : before.bdsYear), {
          path: ["bdsYear"],
          message: "BDS students need a year",
        }),
      req.body,
    );
    if (input.status && input.status !== before.status && !can(req.user, "students.suspend")) {
      throw badRequest("Your role can't suspend or reactivate accounts");
    }
    if (input.track === "mds") input.bdsYear = null;
    const [after] = await db.update(users).set(input).where(eq(users.id, before.id)).returning();
    if (input.status === "suspended") await sessionService.revokeAllForUser(before.id);
    await audit(db, req.user, "student.update", "user", before.id, {
      before: { ...publicUser(before), status: before.status },
      after: { ...publicUser(after), status: after.status },
    });
    res.json({ student: adminStudent(after, can(req.user, "students.pii")) });
  });

  router.post("/:id/grants", requirePermission("students.grant"), async (req, res) => {
    const user = await loadStudent(parse(uuidParam, req.params.id));
    const grant = await grantPlan(db, req.user, user, parse(grantInput, req.body));
    res.status(201).json({ entitlement: grant });
  });

  router.post("/:id/entitlements/:entitlementId/revoke", requirePermission("students.grant"), async (req, res) => {
    const user = await loadStudent(parse(uuidParam, req.params.id));
    const entitlementId = parse(z.coerce.number().int(), req.params.entitlementId);
    const [row] = await db
      .update(entitlements)
      .set({ status: "revoked" })
      .where(and(eq(entitlements.id, entitlementId), eq(entitlements.userId, user.id)))
      .returning();
    if (!row) throw notFound("Access record not found");
    await audit(db, req.user, "entitlement.revoke", "user", user.id, { before: { entitlementId } });
    res.status(204).end();
  });

  router.post("/:id/logout", requirePermission("students.suspend"), async (req, res) => {
    const user = await loadStudent(parse(uuidParam, req.params.id));
    await sessionService.revokeAllForUser(user.id);
    await audit(db, req.user, "student.logout_all", "user", user.id);
    res.status(204).end();
  });

  return router;
}
