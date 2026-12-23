import { eq, sql } from "drizzle-orm";
import { roles } from "../db/schema.js";
import { SYSTEM_ROLES } from "../lib/permissions.js";

/**
 * Make sure the built-in roles exist. Existing ones are left alone (admins may
 * have tuned them), except the owner role, which always has every permission.
 */
export async function ensureSystemRoles(db) {
  for (const role of SYSTEM_ROLES) {
    await db
      .insert(roles)
      .values({ ...role, system: true })
      .onConflictDoNothing({ target: roles.key });
  }
  await db.update(roles).set({ permissions: ["*"], system: true }).where(eq(roles.key, "owner"));
}

export const roleByKey = async (db, key) => (await db.select().from(roles).where(eq(roles.key, key)))[0] ?? null;
export const roleById = async (db, id) => (id ? ((await db.select().from(roles).where(eq(roles.id, id)))[0] ?? null) : null);

/** Attach adminRole (key), roleName and permissions to a user row loaded on its own. */
export async function withRole(db, user) {
  if (!user || user.role !== "admin") return { ...user, adminRole: null, roleName: null, permissions: [] };
  const role = await roleById(db, user.roleId);
  return { ...user, adminRole: role?.key ?? null, roleName: role?.name ?? null, permissions: role?.permissions ?? [] };
}

/** Number of active admins who hold a role with every permission. */
export async function ownerCount(db) {
  const { rows } = await db.execute(sql`
    SELECT count(*)::int AS n FROM users u JOIN roles r ON r.id = u.role_id
    WHERE u.role = 'admin' AND u.status = 'active' AND r.permissions @> '["*"]'::jsonb`);
  return rows[0].n;
}
