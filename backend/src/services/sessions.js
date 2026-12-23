import { and, eq, gt, isNull } from "drizzle-orm";
import { roles, sessions, users } from "../db/schema.js";
import { randomToken, sha256 } from "../lib/crypto.js";

const TOUCH_EVERY_MS = 5 * 60 * 1000;

export function createSessionService({ db, config }) {
  const lifetimeMs = (user) =>
    user.role === "admin"
      ? config.adminSessionHours * 60 * 60 * 1000
      : config.studentSessionDays * 24 * 60 * 60 * 1000;

  return {
    lifetimeMs,

    async create(user, { ip, userAgent }) {
      const token = randomToken();
      await db.insert(sessions).values({
        reauthedAt: new Date(),
        tokenHash: sha256(token),
        userId: user.id,
        ip,
        userAgent: userAgent?.slice(0, 300),
        expiresAt: new Date(Date.now() + lifetimeMs(user)),
      });
      await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      return token;
    },

    /** Resolve a token to { session, user }, sliding the expiry for students. */
    async resolve(token) {
      if (!token) return null;
      const [row] = await db
        .select({ session: sessions, user: users, role: roles })
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .leftJoin(roles, eq(roles.id, users.roleId))
        .where(and(eq(sessions.tokenHash, sha256(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
        .limit(1);
      if (!row || row.user.status !== "active") return null;
      // Admins carry their role's key and permissions on the user object.
      const isAdmin = row.user.role === "admin";
      row.user = {
        ...row.user,
        adminRole: isAdmin ? (row.role?.key ?? null) : null,
        roleName: isAdmin ? (row.role?.name ?? null) : null,
        permissions: isAdmin ? (row.role?.permissions ?? []) : [],
      };

      if (Date.now() - row.session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
        const patch = { lastSeenAt: new Date() };
        if (row.user.role === "student") patch.expiresAt = new Date(Date.now() + lifetimeMs(row.user));
        await db.update(sessions).set(patch).where(eq(sessions.id, row.session.id));
      }
      return row;
    },

    /** Mark this session as just re-verified with an email code. */
    markReauthed: (sessionId) => db.update(sessions).set({ reauthedAt: new Date() }).where(eq(sessions.id, sessionId)),

    revoke: (sessionId) => db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sessionId)),

    revokeAllForUser: (userId) =>
      db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt))),

    listForUser: (userId) =>
      db
        .select({
          id: sessions.id,
          ip: sessions.ip,
          userAgent: sessions.userAgent,
          createdAt: sessions.createdAt,
          lastSeenAt: sessions.lastSeenAt,
        })
        .from(sessions)
        .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date()))),
  };
}
