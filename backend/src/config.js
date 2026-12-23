const list = (value) =>
  (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const env = process.env;
// Treat anything that isn't explicitly development/test as production (fail closed).
const mode = env.NODE_ENV ?? "development";
const isProduction = !["development", "test"].includes(mode);
// "Today", streaks and daily charts follow this timezone (Postgres sessions use it too).
export const TIMEZONE = env.APP_TIMEZONE || "Asia/Kolkata";
process.env.TZ = TIMEZONE;

function required(name, devDefault) {
  const value = env[name] || (isProduction ? undefined : devDefault);
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export const config = {
  isProduction,
  port: Number(env.PORT ?? 8200),
  databaseUrl: required("DATABASE_URL", "postgres://cuspyd:cuspyd@localhost:55470/cuspyd"),

  // Browser origins allowed to make state-changing requests (CSRF) and CORS calls.
  appOrigins: list(env.APP_ORIGINS ?? "http://localhost:5173"),
  // Public URL of the site, used in email links.
  appUrl: env.APP_URL ?? "http://localhost:5173",
  trustProxy: env.TRUST_PROXY === "1",

  otpSecret: required("OTP_SECRET", "dev-only-otp-secret"),
  otpTtlMinutes: 10,
  otpMaxAttempts: 5,
  otpResendSeconds: 60,
  otpMaxPerHour: 5,
  otpMaxFailedPerDay: 20,

  sessionCookie: "cuspyd_session",
  studentSessionDays: 30,
  adminSessionHours: 12,

  smtp: {
    host: env.SMTP_HOST ?? "localhost",
    port: Number(env.SMTP_PORT ?? 11025),
    secure: env.SMTP_SECURE === "1",
    user: env.SMTP_USER || undefined,
    pass: env.SMTP_PASS || undefined,
    from: env.MAIL_FROM ?? "Cuspyd <no-reply@cuspyd.local>",
  },
  // In development, also print OTPs to the API console.
  logOtps: !isProduction && env.LOG_OTPS !== "0",

  razorpay: {
    keyId: env.RAZORPAY_KEY_ID || "",
    keySecret: env.RAZORPAY_KEY_SECRET || "",
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || "",
  },

  storageDir: env.STORAGE_DIR ?? "./storage",
  maxUploadMb: 50,

  leadsRateLimit: Number(env.LEADS_RATE_LIMIT ?? 20),
  authRateLimit: Number(env.AUTH_RATE_LIMIT ?? 30),
};

/** Payments run in simulated mode when no Razorpay keys are configured (never in production). */
/**
 * Simulated payments only when explicitly enabled, never in production and
 * never on an https site. Without it (and without keys) checkout is unavailable.
 */
export const paymentsSimulated = () =>
  env.PAYMENTS_SIMULATED === "1" && !config.isProduction && !config.appUrl.startsWith("https://");

/** Refuse to boot with unsafe production settings. Called from server.js. */
export function assertSafeConfig() {
  if (!config.isProduction) return;
  const problems = [];
  const secret = env.OTP_SECRET ?? "";
  if (secret.length < 32 || /change-me|dev-only/i.test(secret)) problems.push("OTP_SECRET must be a random string of at least 32 characters");
  const { keyId, keySecret, webhookSecret } = config.razorpay;
  if (!(keyId && keySecret && webhookSecret)) problems.push("RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET are all required");
  if (env.PAYMENTS_SIMULATED === "1") problems.push("PAYMENTS_SIMULATED must not be set in production");
  if (!config.appUrl.startsWith("https://")) problems.push("APP_URL must be the https:// address of the site");
  if (!env.SMTP_HOST) problems.push("SMTP_HOST is required to send login codes");
  if (problems.length) throw new Error(`Unsafe production configuration:\n - ${problems.join("\n - ")}`);
  if (!config.trustProxy) console.warn("TRUST_PROXY is off: behind a reverse proxy every visitor shares one IP for rate limits.");
}
