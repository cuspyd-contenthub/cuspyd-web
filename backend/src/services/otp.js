import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { otpCodes } from "../db/schema.js";
import { hmac, otpCode, safeEqual } from "../lib/crypto.js";
import { badRequest, tooMany } from "../lib/http.js";

const normalize = (email) => email.trim().toLowerCase();

export function createOtpService({ db, config }) {
  const hash = (email, code) => hmac(config.otpSecret, `${normalize(email)}:${code}`);

  return {
    /**
     * Issue a new code, enforcing the resend cooldown and hourly cap.
     * Returns the plain code (to email) — it is never stored.
     */
    async issue({ email, purpose, payload = null, ip = null }) {
      email = normalize(email);
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recent = await db
        .select({ createdAt: otpCodes.createdAt })
        .from(otpCodes)
        .where(and(eq(otpCodes.email, email), eq(otpCodes.purpose, purpose), gt(otpCodes.createdAt, hourAgo)))
        .orderBy(desc(otpCodes.createdAt));

      if (recent.length) {
        const waited = (Date.now() - recent[0].createdAt.getTime()) / 1000;
        if (waited < config.otpResendSeconds) {
          const retryIn = Math.ceil(config.otpResendSeconds - waited);
          throw tooMany(`Please wait ${retryIn}s before requesting another code.`, { retryIn });
        }
      }
      if (recent.length >= config.otpMaxPerHour) {
        throw tooMany("Too many codes requested for this email. Try again in an hour.");
      }

      // Only the newest code is valid.
      await db
        .update(otpCodes)
        .set({ consumedAt: new Date() })
        .where(and(eq(otpCodes.email, email), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt)));

      const code = otpCode();
      await db.insert(otpCodes).values({
        email,
        purpose,
        codeHash: hash(email, code),
        payload,
        ip,
        expiresAt: new Date(Date.now() + config.otpTtlMinutes * 60 * 1000),
      });
      return code;
    },

    /**
     * Check a code. Returns the stored payload on success; throws otherwise.
     * An attempt is reserved atomically *before* comparing, so parallel guesses
     * can't exceed the limit. Failed guesses are also capped per email per day.
     */
    async verify({ email, purpose, code, sessionId = null }) {
      email = normalize(email);
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const [{ failed }] = await db
        .select({ failed: sql`coalesce(sum(${otpCodes.attempts}), 0)`.mapWith(Number) })
        .from(otpCodes)
        .where(and(eq(otpCodes.email, email), gt(otpCodes.createdAt, dayAgo)));
      if (failed >= config.otpMaxFailedPerDay) {
        throw tooMany("Too many wrong codes for this email today. Try again tomorrow or contact support.");
      }

      const [row] = await db
        .select()
        .from(otpCodes)
        .where(and(eq(otpCodes.email, email), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt)))
        .orderBy(desc(otpCodes.createdAt))
        .limit(1);
      if (!row || row.expiresAt < new Date()) {
        throw badRequest("This code has expired. Request a new one.", { code: "otp_expired" });
      }
      // Step-up codes are bound to the session that asked for them.
      if (purpose === "reauth" && row.payload?.sessionId !== sessionId) {
        throw badRequest("This code was issued for another session. Request a new one.", { code: "otp_expired" });
      }

      const reserved = await db
        .update(otpCodes)
        .set({ attempts: sql`${otpCodes.attempts} + 1` })
        .where(and(eq(otpCodes.id, row.id), isNull(otpCodes.consumedAt), lt(otpCodes.attempts, config.otpMaxAttempts), gt(otpCodes.expiresAt, new Date())))
        .returning({ attempts: otpCodes.attempts });
      if (!reserved.length) throw badRequest("Too many wrong attempts. Request a new code.", { code: "otp_locked" });

      if (!safeEqual(row.codeHash, hash(email, code))) {
        const left = config.otpMaxAttempts - reserved[0].attempts;
        throw badRequest(left > 0 ? `That code isn't right. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many wrong attempts. Request a new code.", {
          code: left > 0 ? "otp_invalid" : "otp_locked",
          attemptsLeft: left,
        });
      }

      // Correct: consume atomically (and don't count this try as a failure).
      const consumed = await db
        .update(otpCodes)
        .set({ consumedAt: new Date(), attempts: sql`${otpCodes.attempts} - 1` })
        .where(and(eq(otpCodes.id, row.id), isNull(otpCodes.consumedAt)))
        .returning({ id: otpCodes.id });
      if (!consumed.length) throw badRequest("This code was already used. Request a new one.", { code: "otp_expired" });
      return row.payload;
    },
  };
}
