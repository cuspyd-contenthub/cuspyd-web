import { sql } from "drizzle-orm";

/**
 * Housekeeping, run every few hours: drop expired codes and dead sessions after
 * a week, and close checkout orders that were abandoned (never paid) after 2 days.
 */
export async function runCleanup(db) {
  const otp = await db.execute(sql`DELETE FROM otp_codes WHERE expires_at < now() - interval '7 days'`);
  const sessions = await db.execute(
    sql`DELETE FROM sessions WHERE expires_at < now() - interval '7 days' OR revoked_at < now() - interval '7 days'`,
  );
  const orders = await db.execute(
    sql`UPDATE orders SET status = 'failed', failure_reason = 'Abandoned checkout' WHERE status = 'created' AND created_at < now() - interval '2 days'`,
  );
  return { otpCodes: otp.rowCount, sessions: sessions.rowCount, abandonedOrders: orders.rowCount };
}

export function scheduleCleanup(db, everyHours = 6) {
  const run = () => runCleanup(db).catch((err) => console.error("Cleanup failed:", err.message));
  run();
  return setInterval(run, everyHours * 60 * 60 * 1000).unref();
}
