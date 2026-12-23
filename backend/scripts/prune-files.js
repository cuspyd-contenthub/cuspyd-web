// Deletes uploaded PDFs that no lesson uses. Usage: npm run files:prune [-- --hours 0]
import { config } from "../src/config.js";
import { createDb } from "../src/db/client.js";
import { createLocalStorage } from "../src/lib/storage.js";
import { pruneOrphans } from "../src/services/files.js";

const hoursArg = process.argv.indexOf("--hours");
const olderThanHours = hoursArg > -1 ? Number(process.argv[hoursArg + 1]) : 24;
const { db, pool } = createDb(config.databaseUrl);
const removed = await pruneOrphans(db, createLocalStorage(config.storageDir), { olderThanHours });
console.log(`Removed ${removed} unused file(s).`);
await pool.end();
