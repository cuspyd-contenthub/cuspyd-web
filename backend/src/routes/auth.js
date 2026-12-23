import express from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { users } from "../db/schema.js";
import { templates } from "../lib/email.js";
import { conflict, parse } from "../lib/http.js";
import { mobileNumber } from "../lib/phone.js";
import { requireUser, sessionCookieOptions } from "../middleware/auth.js";
import { withRole } from "../services/roles.js";
import { publicUser } from "./serialize.js";

const email = z.email("Enter a valid email").trim().toLowerCase().max(254);
const code = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

const signupStart = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120),
    email,
    phone: mobileNumber,
    track: z.enum(["bds", "mds"]),
    bdsYear: z.coerce.number().int().min(1).max(4).nullish(),
  })
  .refine((v) => v.track !== "bds" || v.bdsYear, { path: ["bdsYear"], message: "Pick your BDS year" })
  .transform((v) => ({ ...v, bdsYear: v.track === "bds" ? v.bdsYear : null }));

const findByEmail = (db, value) =>
  db
    .select()
    .from(users)
    .where(eq(sql`lower(${users.email})`, value.toLowerCase()))
    .then((r) => r[0]);

export function authRoutes({ db, config, otp, sessionService, mailer }) {
  const router = express.Router();
  // Asking for codes: per IP. Entering codes: per IP + email, so one busy college
  // network (shared IP) doesn't lock everyone out, but guessing is still capped.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.authRateLimit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts from this network. Please wait a few minutes." },
  });
  const verifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.authRateLimit,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${String(req.body?.email ?? "").toLowerCase()}`,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please wait a few minutes." },
  });
  const sendLater = (to, message, meta) => mailer.send(to, message, meta).catch((err) => console.error("Email failed:", err.message));
  // "No account" emails: at most one per address per hour (stops using us to spam someone).
  const noAccountSent = new Map();

  const startSession = async (req, res, user) => {
    const token = await sessionService.create(user, { ip: req.ip, userAgent: req.get("user-agent") });
    res.cookie(config.sessionCookie, token, sessionCookieOptions(config, sessionService.lifetimeMs(user)));
    return publicUser(await withRole(db, user));
  };
  const otpResponse = (to) => ({
    sentTo: to,
    expiresInMinutes: config.otpTtlMinutes,
    resendInSeconds: config.otpResendSeconds,
  });

  // ---- signup: details → emailed code → account created
  router.post("/signup/start", limiter, async (req, res) => {
    const input = parse(signupStart, req.body);
    if (await findByEmail(db, input.email)) {
      throw conflict("An account with this email already exists. Log in instead.", { code: "account_exists" });
    }
    const otpValue = await otp.issue({ email: input.email, purpose: "signup", payload: input, ip: req.ip });
    await mailer.send(input.email, templates.signupOtp({ name: input.name, code: otpValue, minutes: config.otpTtlMinutes }), { otp: otpValue });
    res.status(202).json(otpResponse(input.email));
  });

  router.post("/signup/verify", verifyLimiter, async (req, res) => {
    const input = parse(z.object({ email, code }), req.body);
    const details = await otp.verify({ email: input.email, purpose: "signup", code: input.code });
    if (await findByEmail(db, input.email)) {
      throw conflict("An account with this email already exists. Log in instead.", { code: "account_exists" });
    }
    const [user] = await db
      .insert(users)
      .values({
        email: details.email,
        name: details.name,
        phone: details.phone,
        track: details.track,
        bdsYear: details.bdsYear,
        emailVerifiedAt: new Date(),
      })
      .returning();
    res.status(201).json({ user: await startSession(req, res, user) });
  });

  // ---- login: email → emailed code → session
  router.post("/login/start", limiter, async (req, res) => {
    const input = parse(z.object({ email }), req.body);
    const user = await findByEmail(db, input.email);
    // Same response (and timing) whether or not the account exists, so this can't
    // be used to find out who has an account. The email itself says what to do.
    if (user && user.status === "active") {
      try {
        const otpValue = await otp.issue({ email: input.email, purpose: "login", ip: req.ip });
        sendLater(user.email, templates.loginOtp({ name: user.name, code: otpValue, minutes: config.otpTtlMinutes }), { otp: otpValue });
      } catch (err) {
        if (err.status !== 429) throw err; // cooldown: the earlier code is still valid
      }
    } else if (!user) {
      const last = noAccountSent.get(input.email) ?? 0;
      if (Date.now() - last > 60 * 60 * 1000) {
        noAccountSent.set(input.email, Date.now());
        if (noAccountSent.size > 10_000) noAccountSent.clear();
        sendLater(input.email, templates.noAccount({ signupUrl: `${config.appUrl}/signup` }));
      }
    }
    res.status(202).json(otpResponse(input.email));
  });

  router.post("/login/verify", verifyLimiter, async (req, res) => {
    const input = parse(z.object({ email, code }), req.body);
    await otp.verify({ email: input.email, purpose: "login", code: input.code });
    const user = await findByEmail(db, input.email);
    if (!user || user.status !== "active") throw conflict("This account is not active. Contact support.");
    res.json({ user: await startSession(req, res, user) });
  });

  router.post("/logout", async (req, res) => {
    if (req.session) await sessionService.revoke(req.session.id);
    res.clearCookie(config.sessionCookie, { path: "/" });
    res.status(204).end();
  });

  // ---- step-up: re-confirm with an emailed code before sensitive actions (exports)
  router.post("/reauth/start", limiter, requireUser, async (req, res) => {
    const otpValue = await otp.issue({ email: req.user.email, purpose: "reauth", payload: { sessionId: req.session.id }, ip: req.ip });
    await mailer.send(req.user.email, templates.loginOtp({ name: req.user.name, code: otpValue, minutes: config.otpTtlMinutes }), { otp: otpValue });
    res.status(202).json(otpResponse(req.user.email));
  });

  router.post("/reauth/verify", verifyLimiter, requireUser, async (req, res) => {
    const input = parse(z.object({ code }), req.body);
    await otp.verify({ email: req.user.email, purpose: "reauth", code: input.code, sessionId: req.session.id });
    await sessionService.markReauthed(req.session.id);
    res.json({ reauthedAt: new Date() });
  });

  // 200 either way, so a visitor's page load doesn't log a 401 in the browser console.
  router.get("/me", (req, res) => {
    res.json({ user: req.user ? publicUser(req.user) : null });
  });

  return router;
}
