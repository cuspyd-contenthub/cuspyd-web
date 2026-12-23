import express from "express";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { auditLogs, roles, users } from "../../db/schema.js";
import { audit } from "../../lib/audit.js";
import { badRequest, conflict, forbidden, idParam, notFound, parse, uuidParam } from "../../lib/http.js";
import { ALL_PERMISSIONS, PERMISSION_GROUPS, expandPermissions, hasPermission } from "../../lib/permissions.js";
import { requirePermission } from "../../middleware/auth.js";
import { ownerCount, roleById, withRole } from "../../services/roles.js";
import { getSettings, putSetting } from "../../services/settings.js";
import { publicUser } from "../serialize.js";
import { auditFilterSchema, auditQuery } from "./filters.js";
import { pageOf, pageQuery } from "./util.js";

const isFullAccess = (permissions) => Array.isArray(permissions) && permissions.includes("*");

/** An admin may only hand out permissions they hold themselves (no privilege escalation). */
function assertCanGrant(actor, permissions) {
  if (isFullAccess(actor.permissions)) return;
  if (isFullAccess(permissions)) throw forbidden("Only an owner can grant full access");
  const extra = permissions.find((p) => !hasPermission(actor.permissions, p));
  if (extra) throw forbidden(`You can't grant a permission you don't have (${extra})`);
}

export function settingsAdminRoutes({ db }) {
  const router = express.Router();

  router.get("/", requirePermission("settings.view"), async (_req, res) => res.json({ settings: await getSettings(db) }));

  router.put("/", requirePermission("settings.edit"), async (req, res) => {
    const input = parse(z.object({ freeDailyMcqLimit: z.number().int().min(0).max(1000) }).partial().strict(), req.body);
    const before = await getSettings(db);
    for (const [key, value] of Object.entries(input)) await putSetting(db, key, value);
    const after = await getSettings(db);
    await audit(db, req.user, "settings.update", "settings", null, { before, after });
    res.json({ settings: after });
  });

  return router;
}

// ------------------------------------------------------------- roles

const roleInput = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(60),
    description: z.string().trim().max(300).default(""),
    permissions: z.array(z.enum(ALL_PERMISSIONS)).max(ALL_PERMISSIONS.length),
  })
  .strict();

const roleOut = (r, memberCount = 0) => ({
  id: r.id,
  key: r.key,
  name: r.name,
  description: r.description,
  system: r.system,
  fullAccess: isFullAccess(r.permissions),
  permissions: expandPermissions(r.permissions),
  memberCount,
});

export function roleAdminRoutes({ db, sessionService }) {
  const router = express.Router();

  const memberCounts = async () =>
    Object.fromEntries(
      (await db.select({ roleId: users.roleId, n: count() }).from(users).where(eq(users.role, "admin")).groupBy(users.roleId)).map((r) => [r.roleId, r.n]),
    );

  router.get("/", requirePermission("team.view"), async (_req, res) => {
    const [rows, counts] = await Promise.all([db.select().from(roles).orderBy(asc(roles.id)), memberCounts()]);
    res.json({ roles: rows.map((r) => roleOut(r, counts[r.id] ?? 0)), permissionGroups: PERMISSION_GROUPS });
  });

  router.post("/", requirePermission("roles.manage"), async (req, res) => {
    const input = parse(roleInput, req.body);
    assertCanGrant(req.user, input.permissions);
    const key = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    const [exists] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, key));
    if (exists) throw conflict("A role with this name already exists", { fields: { name: ["A role with this name already exists"] } });
    const [role] = await db.insert(roles).values({ ...input, key, system: false }).returning();
    await audit(db, req.user, "role.create", "role", role.id, { after: roleOut(role) });
    res.status(201).json({ role: roleOut(role) });
  });

  router.patch("/:id", requirePermission("roles.manage"), async (req, res) => {
    const before = await roleById(db, parse(idParam, req.params.id));
    if (!before) throw notFound("Role not found");
    if (isFullAccess(before.permissions)) throw badRequest("The owner role always has full access and can't be edited");
    if (req.user.roleId === before.id) throw badRequest("You can't edit your own role — ask another admin");
    const input = parse(roleInput.partial(), req.body);
    if (input.permissions) assertCanGrant(req.user, input.permissions);
    const [role] = await db.update(roles).set(input).where(eq(roles.id, before.id)).returning();
    // Members' permissions change immediately; nothing to revoke since permissions are read per request.
    await audit(db, req.user, "role.update", "role", role.id, { before: roleOut(before), after: roleOut(role) });
    res.json({ role: roleOut(role, (await memberCounts())[role.id] ?? 0) });
  });

  router.delete("/:id", requirePermission("roles.manage"), async (req, res) => {
    const role = await roleById(db, parse(idParam, req.params.id));
    if (!role) throw notFound("Role not found");
    if (role.system) throw badRequest("Built-in roles can't be deleted");
    const [{ n }] = await db.select({ n: count() }).from(users).where(eq(users.roleId, role.id));
    if (n) throw conflict(`${n} admin${n === 1 ? " has" : "s have"} this role. Move them to another role first.`);
    await db.delete(roles).where(eq(roles.id, role.id));
    await audit(db, req.user, "role.delete", "role", role.id, { before: roleOut(role) });
    res.status(204).end();
  });

  return router;
}

// ------------------------------------------------------------- team (admin accounts)

export function adminUserRoutes({ db, sessionService }) {
  const router = express.Router();

  const adminOut = async (u) => {
    const full = await withRole(db, u);
    return { ...publicUser(full), roleId: u.roleId, status: u.status, lastLoginAt: u.lastLoginAt };
  };

  router.get("/", requirePermission("team.view"), async (_req, res) => {
    const rows = await db.select().from(users).where(eq(users.role, "admin")).orderBy(users.createdAt);
    res.json({ admins: await Promise.all(rows.map(adminOut)) });
  });

  /** Guard shared by add / change role / remove. */
  const assertCanAssign = (actor, role) => {
    if (!role) throw notFound("Role not found");
    assertCanGrant(actor, role.permissions);
  };

  // Add an admin. An existing student account is promoted; otherwise a new account is created.
  router.post("/", requirePermission("team.manage"), async (req, res) => {
    const input = parse(
      z.object({ email: z.email().trim().toLowerCase(), name: z.string().trim().min(1).max(120), roleId: z.number().int() }).strict(),
      req.body,
    );
    const role = await roleById(db, input.roleId);
    assertCanAssign(req.user, role);
    const [existing] = await db.select().from(users).where(eq(sql`lower(${users.email})`, input.email));
    if (existing?.id === req.user.id) throw badRequest("You can't change your own role");
    if (existing?.role === "admin") throw conflict("This person is already on the team");
    const [admin] = existing
      ? await db.update(users).set({ role: "admin", roleId: role.id }).where(eq(users.id, existing.id)).returning()
      : await db.insert(users).values({ email: input.email, name: input.name, role: "admin", roleId: role.id }).returning();
    if (existing) await sessionService.revokeAllForUser(existing.id);
    await audit(db, req.user, "admin.add", "user", admin.id, { after: { email: admin.email, role: role.key } });
    res.status(201).json({ admin: await adminOut(admin) });
  });

  router.patch("/:id", requirePermission("team.manage"), async (req, res) => {
    const id = parse(uuidParam, req.params.id);
    const input = parse(z.object({ roleId: z.number().int().nullable() }).strict(), req.body);
    if (id === req.user.id) throw badRequest("You can't change your own role");
    const [before] = await db.select().from(users).where(and(eq(users.id, id), eq(users.role, "admin")));
    if (!before) throw notFound("Admin not found");
    const currentRole = await roleById(db, before.roleId);
    // Only full-access admins may change or remove another full-access admin.
    if (isFullAccess(currentRole?.permissions) && !isFullAccess(req.user.permissions)) throw forbidden("Only an owner can change another owner");

    let patch;
    let newRole = null;
    if (input.roleId === null) {
      patch = { role: "student", roleId: null };
    } else {
      newRole = await roleById(db, input.roleId);
      assertCanAssign(req.user, newRole);
      patch = { roleId: newRole.id };
    }
    if (isFullAccess(currentRole?.permissions) && !isFullAccess(newRole?.permissions) && (await ownerCount(db)) <= 1) {
      throw badRequest("This is the last owner. Make someone else an owner first.");
    }
    const [after] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
    await sessionService.revokeAllForUser(id);
    await audit(db, req.user, input.roleId === null ? "admin.remove" : "admin.role", "user", id, {
      before: { role: currentRole?.key },
      after: { role: newRole?.key ?? "student" },
    });
    res.json({ admin: after.role === "admin" ? await adminOut(after) : publicUser(after) });
  });

  return router;
}

// ------------------------------------------------------------- audit log

export function auditAdminRoutes({ db }) {
  const router = express.Router();
  router.use(requirePermission("audit.view"));

  router.get("/", async (req, res) => {
    const f = parse(auditFilterSchema.extend(pageQuery.shape), req.query);
    const { where, orderBy } = auditQuery(f);
    const [rows, [{ total }]] = await Promise.all([
      db
        .select({ log: auditLogs, actor: { id: users.id, name: users.name, email: users.email } })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .where(where)
        .orderBy(...orderBy)
        .limit(pageOf(f).limit)
        .offset(pageOf(f).offset),
      db.select({ total: count() }).from(auditLogs).where(where),
    ]);
    res.json({ total, items: rows.map(({ log, actor }) => ({ ...log, actor })) });
  });

  return router;
}
