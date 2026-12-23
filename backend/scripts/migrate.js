import { config } from "../src/config.js";
import { createDb } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrate.js";

const { db, pool } = createDb(config.databaseUrl);
await runMigrations(db);
await pool.end();
console.log("Migrations applied.");
