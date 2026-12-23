import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { TIMEZONE } from "../config.js";
import * as schema from "./schema.js";

export function createDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 10, options: `-c TimeZone=${TIMEZONE}` });
  const db = drizzle(pool, { schema });
  return { db, pool };
}
