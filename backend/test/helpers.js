import os from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { config as baseConfig } from "../src/config.js";
import { createDb } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrate.js";
import { chapters, courses, lessons, plans, questions, subjects, users } from "../src/db/schema.js";
import { createMemoryMailer } from "../src/lib/email.js";
import { createRazorpay } from "../src/lib/razorpay.js";
import { createLocalStorage } from "../src/lib/storage.js";
import { ensureSystemRoles, roleByKey } from "../src/services/roles.js";

export const ORIGIN = "http://localhost:5173";
export const RZP = { keyId: "rzp_test_key", keySecret: "rzp_test_secret", webhookSecret: "whsec_test" };

/**
 * Boots the app against the test database (DATABASE_URL from .env.test),
 * with every table emptied, an in-memory mailer and fake Razorpay keys.
 * `simulatedPayments` toggles the dev payment simulator.
 */
export async function startTestApp({ simulatedPayments = true } = {}) {
  if (!process.env.DATABASE_URL?.endsWith("_test")) throw new Error("Tests must run against a *_test database");
  const { db, pool } = createDb(process.env.DATABASE_URL);
  await runMigrations(db);
  const { rows } = await db.execute(sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
  await db.execute(sql.raw(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`));
  await ensureSystemRoles(db);

  const mailer = createMemoryMailer();
  const state = { simulated: simulatedPayments };
  const config = { ...baseConfig, appOrigins: [ORIGIN], authRateLimit: 10_000, leadsRateLimit: 10_000 };
  const app = createApp({
    db,
    config,
    mailer,
    storage: createLocalStorage(path.join(os.tmpdir(), "cuspyd-test-storage")),
    razorpay: createRazorpay(RZP),
    simulated: () => state.simulated,
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  return {
    db,
    mailer,
    state,
    base,
    async close() {
      await new Promise((r) => server.close(r));
      await pool.end();
    },
    /** A tiny cookie-keeping client, like a browser tab. */
    client() {
      let cookie = "";
      const call = async (method, url, body, headers = {}) => {
        const res = await fetch(base + url, {
          method,
          headers: {
            Origin: ORIGIN,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
            ...(cookie ? { Cookie: cookie } : {}),
            ...headers,
          },
          body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
        });
        const set = res.headers.get("set-cookie");
        if (set) cookie = set.split(";")[0];
        const text = await res.text();
        let json = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = text;
        }
        return { status: res.status, body: json };
      };
      return {
        cookie: () => cookie,
        get: (url, h) => call("GET", url, undefined, h),
        post: (url, body, h) => call("POST", url, body ?? {}, h),
        put: (url, body, h) => call("PUT", url, body, h),
        patch: (url, body, h) => call("PATCH", url, body, h),
        del: (url, h) => call("DELETE", url, undefined, h),
      };
    },
    lastOtp(email) {
      const mail = [...mailer.outbox].reverse().find((m) => m.to === email && m.otp);
      return mail?.otp;
    },
  };
}

/** Sign up through the real OTP flow and return a logged-in client. */
export async function signUp(t, { name = "Test Student", email, track = "bds", bdsYear = 2, phone = "+91 98765 43210" } = {}) {
  const c = t.client();
  const start = await c.post("/auth/signup/start", { name, email, phone, track, bdsYear: track === "bds" ? bdsYear : null });
  if (start.status !== 202) throw new Error(`signup start ${start.status} ${JSON.stringify(start.body)}`);
  const verify = await c.post("/auth/signup/verify", { email, code: t.lastOtp(email) });
  if (verify.status !== 201) throw new Error(`signup verify ${verify.status} ${JSON.stringify(verify.body)}`);
  c.user = verify.body.user;
  return c;
}

/** Make an admin and log them in through the real OTP login. */
const adminClients = new Map();
export async function adminClient(t, { email = "admin@test.dev", adminRole = "owner" } = {}) {
  const role = await roleByKey(t.db, adminRole);
  // Reuse the session: logging in again within a minute would hit the resend cooldown.
  if (adminClients.has(email)) return adminClients.get(email);
  await t.db.insert(users).values({ email, name: "Ada Admin", role: "admin", roleId: role.id }).onConflictDoNothing();
  const c = t.client();
  await c.post("/auth/login/start", { email });
  const res = await c.post("/auth/login/verify", { email, code: t.lastOtp(email) });
  if (res.status !== 200) throw new Error(`admin login ${res.status} ${JSON.stringify(res.body)}`);
  adminClients.set(email, c);
  return c;
}

/** Minimal catalogue: plans, a BDS year-2 course, a BDS year-1 course and an MDS course. */
export async function seedCatalogue(db) {
  const all = ["video", "notes", "mcq_set", "flashcards", "test"];
  const [foundation, pro, elite] = await db
    .insert(plans)
    .values([
      { slug: "bds-foundation", name: "BDS Foundation", bdsCoverage: "own_year", coversMds: false, unlocks: all, priceMonthly: 59900, priceAnnual: 449900 },
      { slug: "bds-all-access-pro", name: "BDS All-Access Pro", bdsCoverage: "all", coversMds: false, unlocks: all, priceMonthly: 89900, priceAnnual: 699900 },
      { slug: "neet-mds-next-elite", name: "NEET MDS & NExT Elite", bdsCoverage: "all", coversMds: true, unlocks: all, priceMonthly: 129900, priceAnnual: 999900 },
    ])
    .returning();

  const make = async (course, lessonDefs) => {
    const [c] = await db.insert(courses).values(course).returning();
    const [s] = await db.insert(subjects).values({ courseId: c.id, title: "Subject" }).returning();
    const [ch] = await db.insert(chapters).values({ subjectId: s.id, title: "Chapter" }).returning();
    const out = {};
    for (const [i, def] of lessonDefs.entries()) {
      const [l] = await db.insert(lessons).values({ chapterId: ch.id, sort: i, ...def.lesson }).returning();
      if (def.questions) await db.insert(questions).values(def.questions.map((q, j) => ({ ...q, lessonId: l.id, sort: j })));
      out[def.key] = l;
    }
    return { course: c, lessons: out };
  };

  const qs = [
    { stem: "Q1", options: ["a", "b", "c", "d"], answerIndex: 0, explanation: "because a" },
    { stem: "Q2", options: ["a", "b", "c", "d"], answerIndex: 1, explanation: "because b" },
    { stem: "Q3", options: ["a", "b", "c", "d"], answerIndex: 2, explanation: "because c" },
    { stem: "Q4", options: ["a", "b", "c", "d"], answerIndex: 3, explanation: "because d" },
  ];

  const year2 = await make({ slug: "bds-year-2", title: "2nd year BDS", track: "bds", bdsYear: 2 }, [
    { key: "freeVideo", lesson: { type: "video", title: "Free video", isFree: true, data: { provider: "url", url: "https://example.com/v.mp4" } } },
    { key: "paidVideo", lesson: { type: "video", title: "Paid video", data: { provider: "url", url: "https://example.com/secret.mp4" } } },
    { key: "freeMcq", lesson: { type: "mcq_set", title: "Free MCQs", isFree: true }, questions: qs },
    { key: "test", lesson: { type: "test", title: "Mini test", data: { durationMin: 10, negativeMarks: 0.25 } }, questions: qs },
  ]);
  const year1 = await make({ slug: "bds-year-1", title: "1st year BDS", track: "bds", bdsYear: 1 }, [
    { key: "paidVideo", lesson: { type: "video", title: "Y1 paid video", data: { provider: "url", url: "https://example.com/y1.mp4" } } },
  ]);
  const mds = await make({ slug: "neet-mds", title: "NEET MDS", track: "mds" }, [
    { key: "paidVideo", lesson: { type: "video", title: "MDS paid video", data: { provider: "url", url: "https://example.com/mds.mp4" } } },
  ]);

  return { plans: { foundation, pro, elite }, year2, year1, mds };
}
