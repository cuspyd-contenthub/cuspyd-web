import { createApp } from "./app.js";
import { assertSafeConfig, config, paymentsSimulated } from "./config.js";
import { createDb } from "./db/client.js";
import { runMigrations } from "./db/migrate.js";
import { createMailer } from "./lib/email.js";
import { createRazorpay } from "./lib/razorpay.js";
import { createLocalStorage } from "./lib/storage.js";
import { ensureSystemRoles } from "./services/roles.js";
import { scheduleCleanup } from "./services/maintenance.js";

assertSafeConfig();
const { db, pool } = createDb(config.databaseUrl);
await runMigrations(db);
await ensureSystemRoles(db);
scheduleCleanup(db);

const app = createApp({
  db,
  config,
  mailer: createMailer(config.smtp, { logOtps: config.logOtps }),
  storage: createLocalStorage(config.storageDir),
  razorpay: createRazorpay(config.razorpay),
  simulated: paymentsSimulated,
});

const server = app.listen(config.port, () => {
  console.log(`Cuspyd API listening on http://localhost:${config.port}/api`);
  console.log(`Payments: ${paymentsSimulated() ? "SIMULATED (no Razorpay keys set)" : "Razorpay"}`);
});

function shutdown() {
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
