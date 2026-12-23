// Usage: npm run admin:create -- you@example.com "Your Name" [owner|admin|content|support|<custom role key>]
import { eq, sql } from "drizzle-orm";
import { config } from "../src/config.js";
import { createDb } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrate.js";
import { users } from "../src/db/schema.js";
import { ensureSystemRoles, roleByKey } from "../src/services/roles.js";

const [email, name, roleKey = "owner"] = process.argv.slice(2);
if (!email || !name) {
  console.error('Usage: npm run admin:create -- you@example.com "Your Name" [owner|admin|content|support]');
  process.exit(1);
}

const { db, pool } = createDb(config.databaseUrl);
await runMigrations(db);
await ensureSystemRoles(db);
const role = await roleByKey(db, roleKey);
if (!role) {
  console.error(`No role "${roleKey}". Built-in roles: owner, admin, content, support.`);
  await pool.end();
  process.exit(1);
}
const normalized = email.trim().toLowerCase();
const [existing] = await db.select().from(users).where(eq(sql`lower(${users.email})`, normalized));
if (existing) {
  await db.update(users).set({ role: "admin", roleId: role.id }).where(eq(users.id, existing.id));
  console.log(`${normalized} is now an admin (${role.name}).`);
} else {
  await db.insert(users).values({ email: normalized, name, role: "admin", roleId: role.id });
  console.log(`Created admin ${normalized} (${role.name}). Log in at ${config.appUrl}/login with an email code.`);
}
await pool.end();
