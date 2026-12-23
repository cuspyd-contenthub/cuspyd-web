import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";

export const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../../drizzle");

export function runMigrations(db) {
  return migrate(db, { migrationsFolder: MIGRATIONS_DIR });
}
