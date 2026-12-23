import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { eq, sql } from "drizzle-orm";
import { auditLogs, testAttempts, users } from "../src/db/schema.js";
import { adminClient, seedCatalogue, signUp, startTestApp } from "./helpers.js";

let t;
let cat;
before(async () => {
  t = await startTestApp();
  cat = await seedCatalogue(t.db);
});
after(() => t.close());

/** Complete the emailed step-up check for an admin client. */
async function reauth(client, email) {
  assert.equal((await client.post("/auth/reauth/start")).status, 202);
  const mail = [...t.mailer.outbox].reverse().find((m) => m.to === email && m.otp);
  const res = await client.post("/auth/reauth/verify", { code: mail.otp });
  assert.equal(res.status, 200);
}

describe("roles and permissions", () => {
  test("owner creates a custom role; a member gets exactly those permissions", async () => {
    const owner = await adminClient(t);
    const roles = await owner.get("/admin/roles");
    assert.ok(roles.body.permissionGroups.length > 0);

    const created = await owner.post("/admin/roles", {
      name: "Counsellor",
      description: "Talks to students",
      permissions: ["dashboard.view", "students.view", "students.grant", "plans.view"],
    });
    assert.equal(created.status, 201);

    const add = await owner.post("/admin/admins", { email: "counsellor@test.dev", name: "Cara Counsellor", roleId: created.body.role.id });
    assert.equal(add.status, 201);
    const c = await adminClient(t, { email: "counsellor@test.dev", adminRole: "counsellor" });
    const me = await c.get("/auth/me");
    assert.deepEqual(me.body.user.permissions.sort(), ["dashboard.view", "plans.view", "students.grant", "students.view"]);

    assert.equal((await c.get("/admin/students")).status, 200);
    assert.equal((await c.get("/admin/orders")).status, 403);
    assert.equal((await c.post("/admin/students", {})).status, 403); // no students.create

    // Role edits take effect immediately.
    await owner.patch(`/admin/roles/${created.body.role.id}`, { permissions: ["dashboard.view", "students.view", "orders.view"] });
    assert.equal((await c.get("/admin/orders")).status, 200);
  });

  test("no privilege escalation", async () => {
    const owner = await adminClient(t);
    const roles = (await owner.get("/admin/roles")).body.roles;
    const byKey = Object.fromEntries(roles.map((r) => [r.key, r]));

    // An "admin" (no team.manage) can't add people at all.
    const admin = await adminClient(t, { email: "plainadmin@test.dev", adminRole: "admin" });
    assert.equal((await admin.post("/admin/admins", { email: "x@test.dev", name: "X", roleId: byKey.owner.id })).status, 403);
    assert.equal((await admin.post("/admin/roles", { name: "Sneaky", permissions: ["*"] })).status, 403);

    // A role with team.manage but not orders.refund can't hand out orders.refund or owner.
    const mgr = await owner.post("/admin/roles", { name: "Team lead", permissions: ["team.view", "team.manage", "roles.manage", "students.view"] });
    await owner.post("/admin/admins", { email: "lead@test.dev", name: "Lee Lead", roleId: mgr.body.role.id });
    const lead = await adminClient(t, { email: "lead@test.dev", adminRole: "team-lead" });
    assert.equal((await lead.post("/admin/admins", { email: "y@test.dev", name: "Y", roleId: byKey.owner.id })).status, 403);
    assert.equal((await lead.post("/admin/roles", { name: "Refunder", permissions: ["orders.refund"] })).status, 403);
    assert.equal((await lead.patch(`/admin/roles/${mgr.body.role.id}`, { permissions: ["*"] })).status, 400); // can't edit own role / "*" isn't a key
    assert.equal((await owner.patch(`/admin/roles/${byKey.owner.id}`, { name: "Boss" })).status, 400); // owner role is fixed
    assert.equal((await owner.del(`/admin/roles/${byKey.support.id}`)).status, 400); // built-in
  });

  test("the last owner can't be demoted, and nobody changes their own role", async () => {
    const owner = await adminClient(t);
    const me = (await owner.get("/auth/me")).body.user;
    assert.equal((await owner.patch(`/admin/admins/${me.id}`, { roleId: null })).status, 400);
    const [row] = await t.db.select().from(users).where(eq(users.email, "admin@test.dev"));
    assert.equal(row.role, "admin");
  });
});

describe("student profiles, filters and personal data", () => {
  test("admin creates a student with a plan; the student can log in", async () => {
    const owner = await adminClient(t);
    const res = await owner.post("/admin/students", {
      name: "Walk-in Student",
      email: "walkin@test.dev",
      phone: "+91 90000 11111",
      track: "bds",
      bdsYear: 3,
      grant: { plan: "bds-all-access-pro", days: 30, note: "Paid at the counter" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.entitlement.source, "admin_grant");
    assert.match(t.mailer.outbox.at(-1).subject, /account is ready/);
    assert.equal((await owner.post("/admin/students", { name: "Dup", email: "WALKIN@test.dev", phone: "+91 90000 11111", track: "mds" })).status, 409);

    const c = t.client();
    await c.post("/auth/login/start", { email: "walkin@test.dev" });
    const login = await c.post("/auth/login/verify", { email: "walkin@test.dev", code: t.lastOtp("walkin@test.dev") });
    assert.equal(login.status, 200);
    assert.equal((await c.get(`/lessons/${cat.year2.lessons.paidVideo.id}`)).status, 200);
  });

  test("filters: several BDS years, plan, paid", async () => {
    await signUp(t, { email: "y1@test.dev", bdsYear: 1 });
    await signUp(t, { email: "y4@test.dev", bdsYear: 4 });
    const owner = await adminClient(t);
    const years = await owner.get("/admin/students?track=bds&bdsYear=1,4");
    assert.deepEqual(years.body.items.map((s) => s.bdsYear).sort(), [1, 4]);
    const pro = await owner.get("/admin/students?plan=bds-all-access-pro");
    assert.deepEqual(pro.body.items.map((s) => s.email), ["walkin@test.dev"]);
    const free = await owner.get("/admin/students?paid=no&sort=name&dir=asc");
    assert.ok(free.body.items.every((s) => s.plans.length === 0));
  });

  test("emails and phones are masked without the personal-data permission", async () => {
    const content = await adminClient(t, { email: "c2@test.dev", adminRole: "content" });
    assert.equal((await content.get("/admin/students")).status, 403);

    const owner = await adminClient(t);
    const role = await owner.post("/admin/roles", { name: "Viewer", permissions: ["students.view"] });
    await owner.post("/admin/admins", { email: "viewer@test.dev", name: "Vic Viewer", roleId: role.body.role.id });
    const viewer = await adminClient(t, { email: "viewer@test.dev", adminRole: "viewer" });
    const list = await viewer.get("/admin/students?q=walkin");
    assert.equal(list.body.items[0].email, "w•••n@test.dev");
    assert.match(list.body.items[0].phone, /^\+91 ••••••1111$/);

    // Same for orders and leads.
    await owner.patch(`/admin/roles/${role.body.role.id}`, { permissions: ["students.view", "orders.view", "leads.view"] });
    await t.client().post("/leads", { name: "Lead", email: "lead.person@test.dev", phone: "+91 91111 22222", interest: "newsletter" });
    const leads = await viewer.get("/admin/leads");
    assert.ok(leads.body.items.every((l) => l.piiMasked && !l.email.includes("lead.person")));
    const orders = await viewer.get("/admin/orders");
    assert.ok(orders.body.items.every((o) => o.student.piiMasked));
  });
});

describe("secure exports", () => {
  test("need permission, a fresh email check, and are audited", async () => {
    const owner = await adminClient(t);
    const first = await owner.get("/admin/exports/students.csv");
    // Logging in counts as a fresh check; simulate an old one.
    if (first.status === 200) {
      await t.db.execute(sql`UPDATE sessions SET reauthed_at = now() - interval '1 hour'`);
    }
    const stale = await owner.get("/admin/exports/students.csv?track=bds");
    assert.equal(stale.status, 403);
    assert.equal(stale.body.code, "reauth_required");

    await reauth(owner, "admin@test.dev");
    const csv = await owner.get("/admin/exports/students.csv?track=bds&bdsYear=1,4");
    assert.equal(csv.status, 200);
    const lines = csv.body.replace(/^\uFEFF/, "").trim().split("\r\n");
    assert.equal(lines.length, 3); // header + 2 students
    assert.match(lines[0], /"email","phone"/);

    const support = await adminClient(t, { email: "s2@test.dev", adminRole: "support" });
    assert.equal((await support.get("/admin/exports/students.csv")).status, 403); // no students.export

    const logs = await t.db.select().from(auditLogs).where(eq(auditLogs.action, "data.export"));
    assert.ok(logs.length >= 1); // every successful export is recorded
    assert.equal(logs.at(-1).after.rows, 2);
    assert.equal(logs.at(-1).after.filters.bdsYear, "1,4");
  });

  test("CSV cells can't smuggle spreadsheet formulas", async () => {
    await t.client().post("/leads", { name: "=HYPERLINK(\"http://evil\")", email: "f@test.dev", interest: "newsletter" });
    const owner = await adminClient(t);
    const csv = await owner.get("/admin/exports/leads.csv");
    assert.match(csv.body, /"'=HYPERLINK/);
  });
});

describe("security fixes", () => {
  test("parallel OTP guesses can't exceed the attempt limit", async () => {
    const email = "brute@test.dev";
    const c = t.client();
    await c.post("/auth/signup/start", { name: "B", email, phone: "+91 98765 43210", track: "mds" });
    const guesses = await Promise.all(Array.from({ length: 12 }, (_, i) => c.post("/auth/signup/verify", { email, code: String(100000 + i) })));
    const evaluated = guesses.filter((g) => g.body?.code === "otp_invalid" || (g.body?.code === "otp_locked" && g.body.attemptsLeft === 0));
    assert.ok(evaluated.length <= 5, `evaluated ${evaluated.length} guesses`);
    const real = await c.post("/auth/signup/verify", { email, code: t.lastOtp(email) });
    assert.equal(real.status, 400); // the code is burned
  });

  test("login/start answers the same for existing and unknown emails, even on cooldown", async () => {
    const c = t.client();
    const a1 = await c.post("/auth/login/start", { email: "y1@test.dev" });
    const a2 = await c.post("/auth/login/start", { email: "y1@test.dev" }); // cooldown hidden
    const b = await c.post("/auth/login/start", { email: "ghost@test.dev" });
    assert.deepEqual([a1.status, a2.status, b.status], [202, 202, 202]);
  });

  test("tests: late submissions score nothing; answers to other questions are ignored", async () => {
    const owner = await adminClient(t);
    const s = await signUp(t, { email: "late@test.dev" });
    await owner.post(`/admin/students/${s.user.id}/grants`, { plan: "bds-all-access-pro", days: 30 });
    const testId = cat.year2.lessons.test.id;
    const start = await s.post(`/tests/${testId}/attempts`);
    await t.db.update(testAttempts).set({ startedAt: new Date(Date.now() - 60 * 60 * 1000) }).where(eq(testAttempts.id, start.body.attemptId));
    const ids = start.body.questions.map((q) => q.id);
    const late = await s.put(`/tests/${testId}/attempts/${start.body.attemptId}`, { answers: { [ids[0]]: 0, 999999: 1 } });
    assert.equal(late.body.late, true);
    assert.equal(late.body.score, 0);
  });

  test("video lessons only accept https links on allowed hosts", async () => {
    const owner = await adminClient(t);
    const tree = await owner.get(`/admin/content/courses/${cat.year2.course.id}/tree`);
    const chapterId = tree.body.subjects[0].chapters[0].id;
    const make = (provider, url) => owner.post("/admin/content/lessons", { chapterId, type: "video", title: "V", data: { provider, url } });
    assert.equal((await make("url", "javascript:alert(1)")).status, 422);
    assert.equal((await make("youtube", "https://evil.example/watch?v=x")).status, 422);
    assert.equal((await make("youtube", "http://www.youtube.com/watch?v=abc")).status, 422);
    assert.equal((await make("youtube", "https://www.youtube.com/watch?v=abc")).status, 201);
  });

  test("analytics need analytics.view and compare with the previous period", async () => {
    const owner = await adminClient(t);
    const res = await owner.get("/admin/analytics?range=30d&track=bds");
    assert.equal(res.status, 200);
    assert.equal(res.body.series.length, 31);
    assert.ok(res.body.current.signups >= 3);
    assert.equal(res.body.funnel.length, 4);
    const content = await adminClient(t, { email: "c2@test.dev", adminRole: "content" });
    assert.equal((await content.get("/admin/analytics")).status, 403);
    const dash = await content.get("/admin/dashboard");
    assert.equal(dash.status, 200);
    assert.equal(dash.body.kpis.revenueTotal, null);
  });
});
