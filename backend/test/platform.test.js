import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { auditLogs, entitlements, orders } from "../src/db/schema.js";
import { hmac } from "../src/lib/crypto.js";
import { ORIGIN, RZP, adminClient, seedCatalogue, signUp, startTestApp } from "./helpers.js";

let t;
let cat;
before(async () => {
  t = await startTestApp();
  cat = await seedCatalogue(t.db);
});
after(() => t.close());

describe("signup and login with email OTP", () => {
  test("signup creates the account only after the emailed code is verified", async () => {
    const c = t.client();
    const email = "riya@test.dev";
    const start = await c.post("/auth/signup/start", { name: "Riya Sen", email, phone: "+91 98765 43210", track: "bds", bdsYear: 2 });
    assert.equal(start.status, 202);
    assert.match(t.mailer.outbox.at(-1).subject, /verification code/);

    assert.equal((await c.get("/auth/me")).body.user, null);

    const wrong = await c.post("/auth/signup/verify", { email, code: "000000" });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.body.code, "otp_invalid");
    assert.equal(wrong.body.attemptsLeft, 4);

    const ok = await c.post("/auth/signup/verify", { email, code: t.lastOtp(email) });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.user.track, "bds");
    assert.equal(ok.body.user.bdsYear, 2);

    const me = await c.get("/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, email);
  });

  test("a code can't be reused and expires after five wrong attempts", async () => {
    const email = "kabir@test.dev";
    const c = t.client();
    await c.post("/auth/signup/start", { name: "Kabir", email, phone: "+91 91234 56789", track: "mds" });
    const code = t.lastOtp(email);
    for (let i = 0; i < 5; i++) await c.post("/auth/signup/verify", { email, code: "111111" });
    const locked = await c.post("/auth/signup/verify", { email, code });
    assert.equal(locked.status, 400);
    assert.equal(locked.body.code, "otp_locked");
  });

  test("BDS signup requires a year; duplicate email is refused; resend has a cooldown", async () => {
    const c = t.client();
    const noYear = await c.post("/auth/signup/start", { name: "X", email: "x@test.dev", phone: "+91 98765 43210", track: "bds" });
    assert.equal(noYear.status, 422);
    assert.ok(noYear.body.fields.bdsYear);

    const noPhone = await c.post("/auth/signup/start", { name: "X", email: "x@test.dev", track: "mds" });
    assert.equal(noPhone.status, 422);
    assert.ok(noPhone.body.fields.phone);
    const badPhone = await c.post("/auth/signup/start", { name: "X", email: "x@test.dev", phone: "+91 12345", track: "mds" });
    assert.ok(badPhone.body.fields.phone);

    const dup = await c.post("/auth/signup/start", { name: "Riya", email: "RIYA@test.dev", phone: "+91 98765 43210", track: "bds", bdsYear: 2 });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.code, "account_exists");

    const meera = { name: "Meera", email: "meera@test.dev", phone: "+91 98765 43210", track: "bds", bdsYear: 1 };
    await c.post("/auth/signup/start", meera);
    const again = await c.post("/auth/signup/start", meera);
    assert.equal(again.status, 429);
    assert.ok(again.body.retryIn > 0);
  });

  test("login sends a code to existing users and the same response to unknown emails", async () => {
    const c = t.client();
    const known = await c.post("/auth/login/start", { email: "riya@test.dev" });
    const unknown = await c.post("/auth/login/start", { email: "nobody@test.dev" });
    assert.equal(known.status, 202);
    assert.equal(unknown.status, 202);
    assert.deepEqual(Object.keys(known.body), Object.keys(unknown.body));
    assert.match(t.mailer.outbox.find((m) => m.to === "nobody@test.dev").subject, /No Cuspyd account/);

    const ok = await c.post("/auth/login/verify", { email: "riya@test.dev", code: t.lastOtp("riya@test.dev") });
    assert.equal(ok.status, 200);
    assert.equal((await c.get("/auth/me")).body.user.email, "riya@test.dev");

    assert.equal((await c.post("/auth/logout")).status, 204);
    assert.equal((await c.get("/auth/me")).body.user, null);
  });

  test("writes from another site are blocked", async () => {
    const c = t.client();
    const res = await c.post("/auth/login/start", { email: "riya@test.dev" }, { Origin: "https://evil.example" });
    assert.equal(res.status, 403);
  });
});

describe("track-based access and the free tier", () => {
  test("a BDS student sees BDS courses only; free lessons open, paid ones return 402 with plans", async () => {
    const c = await signUp(t, { email: "bds2@test.dev", bdsYear: 2 });
    const list = await c.get("/courses");
    assert.deepEqual(list.body.courses.map((x) => x.slug), ["bds-year-2", "bds-year-1"]); // own year first

    assert.equal((await c.get("/courses/neet-mds")).status, 404);
    assert.equal((await c.get(`/lessons/${cat.mds.lessons.paidVideo.id}`)).status, 404);

    const free = await c.get(`/lessons/${cat.year2.lessons.freeVideo.id}`);
    assert.equal(free.status, 200);
    assert.equal(free.body.video.url, "https://example.com/v.mp4");

    const paid = await c.get(`/lessons/${cat.year2.lessons.paidVideo.id}`);
    assert.equal(paid.status, 402);
    assert.equal(paid.body.code, "locked");
    assert.equal(paid.body.video, undefined); // content never leaks
    assert.deepEqual(paid.body.plans.map((p) => p.slug), ["bds-foundation", "bds-all-access-pro", "neet-mds-next-elite"]);
  });

  test("an MDS student can see the MDS course and browse BDS courses", async () => {
    const c = await signUp(t, { email: "mds@test.dev", track: "mds" });
    const list = await c.get("/courses");
    assert.equal(list.body.courses[0].slug, "neet-mds");
    assert.equal(list.body.courses.length, 3);
    const paid = await c.get(`/lessons/${cat.mds.lessons.paidVideo.id}`);
    assert.deepEqual(paid.body.plans.map((p) => p.slug), ["neet-mds-next-elite"]);
  });

  test("free users get a daily cap on practice MCQs", async () => {
    const admin = await adminClient(t);
    await admin.put("/admin/settings", { freeDailyMcqLimit: 2 });

    const c = await signUp(t, { email: "capped@test.dev" });
    const lesson = await c.get(`/lessons/${cat.year2.lessons.freeMcq.id}`);
    assert.equal(lesson.body.freeMcqsLeftToday, 2);
    assert.equal(lesson.body.questions[0].answerIndex, undefined); // answers are not sent up front
    const [q1, q2, q3] = lesson.body.questions;

    const a1 = await c.post(`/questions/${q1.id}/answer`, { selectedIndex: 0 });
    assert.equal(a1.body.correct, true);
    assert.equal(a1.body.explanation, "because a");
    assert.equal(a1.body.freeMcqsLeftToday, 1);
    await c.post(`/questions/${q2.id}/answer`, { selectedIndex: 0 });
    const blocked = await c.post(`/questions/${q3.id}/answer`, { selectedIndex: 0 });
    assert.equal(blocked.status, 402);
    assert.equal(blocked.body.code, "daily_limit");

    await admin.put("/admin/settings", { freeDailyMcqLimit: 20 });
  });
});

describe("payments and entitlements", () => {
  test("simulated checkout unlocks the plan; own-year plans cover only that year", async () => {
    const c = await signUp(t, { email: "buyer@test.dev", bdsYear: 2 });
    const order = await c.post("/checkout/orders", { plan: "bds-foundation", billing: "monthly" });
    assert.equal(order.status, 201);
    assert.equal(order.body.mode, "simulated");
    assert.equal(order.body.amount, 59900);

    const paid = await c.post(`/checkout/orders/${order.body.orderId}/simulate`, { outcome: "success" });
    assert.equal(paid.body.status, "paid");

    assert.equal((await c.get(`/lessons/${cat.year2.lessons.paidVideo.id}`)).status, 200);
    assert.equal((await c.get(`/lessons/${cat.year1.lessons.paidVideo.id}`)).status, 402);

    const dash = await c.get("/me/dashboard");
    assert.equal(dash.body.isPaid, true);
    assert.equal(dash.body.plans[0].bdsYear, 2);
    assert.equal(dash.body.freeMcqsLeftToday, null);
    assert.match(t.mailer.outbox.at(-1).subject, /Payment received/);
  });

  test("renewing early extends from the current end date", async () => {
    const c = await signUp(t, { email: "renew@test.dev" });
    for (let i = 0; i < 2; i++) {
      const o = await c.post("/checkout/orders", { plan: "bds-all-access-pro", billing: "monthly" });
      await c.post(`/checkout/orders/${o.body.orderId}/simulate`, { outcome: "success" });
    }
    const rows = await t.db.select().from(entitlements).where(eq(entitlements.userId, c.user.id));
    assert.equal(rows.length, 2);
    const [first, second] = rows.sort((a, b) => a.startsAt - b.startsAt);
    assert.equal(second.startsAt.getTime(), first.endsAt.getTime());
  });

  test("an MDS student can't buy a one-year BDS plan", async () => {
    const c = await signUp(t, { email: "mds2@test.dev", track: "mds" });
    const res = await c.post("/checkout/orders", { plan: "bds-foundation", billing: "annual" });
    assert.equal(res.status, 400);
  });

  test("Razorpay: signature checks, and callback + webhook fulfil exactly once", async () => {
    t.state.simulated = false;
    try {
      const c = await signUp(t, { email: "rzp@test.dev" });
      const [order] = await t.db
        .insert(orders)
        .values({ userId: c.user.id, planId: cat.plans.pro.id, billing: "annual", amount: 699900, razorpayOrderId: "order_TEST1" })
        .returning();

      const bad = await c.post("/checkout/verify", {
        orderId: order.id,
        razorpay_order_id: "order_TEST1",
        razorpay_payment_id: "pay_1",
        razorpay_signature: "forged",
      });
      assert.equal(bad.status, 400);

      const good = await c.post("/checkout/verify", {
        orderId: order.id,
        razorpay_order_id: "order_TEST1",
        razorpay_payment_id: "pay_1",
        razorpay_signature: hmac(RZP.keySecret, "order_TEST1|pay_1"),
      });
      assert.equal(good.status, 200);
      assert.equal(good.body.status, "paid");

      const event = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_TEST1" } } } });
      const hook = (signature) =>
        fetch(`${t.base}/webhooks/razorpay`, { method: "POST", headers: { "Content-Type": "application/json", "X-Razorpay-Signature": signature }, body: event });
      assert.equal((await hook("nope")).status, 400);
      assert.equal((await hook(hmac(RZP.webhookSecret, event))).status, 200);
      assert.equal((await hook(hmac(RZP.webhookSecret, event))).status, 200);

      const ents = await t.db.select().from(entitlements).where(eq(entitlements.orderId, order.id));
      assert.equal(ents.length, 1);

      // Refund through the webhook revokes the access.
      const refund = JSON.stringify({ event: "refund.processed", payload: { payment: { entity: { id: "pay_1", order_id: "order_TEST1" } } } });
      await fetch(`${t.base}/webhooks/razorpay`, { method: "POST", headers: { "X-Razorpay-Signature": hmac(RZP.webhookSecret, refund) }, body: refund });
      assert.equal((await c.get(`/lessons/${cat.year2.lessons.paidVideo.id}`)).status, 402);
    } finally {
      t.state.simulated = true;
    }
  });
});

describe("tests and leaderboard", () => {
  test("negative marking, review and ranking", async () => {
    const a = await signUp(t, { name: "Aarav Mehta", email: "aarav@test.dev" });
    const b = await signUp(t, { name: "Nikhil Verma", email: "nikhil@test.dev" });
    const admin = await adminClient(t);
    for (const c of [a, b]) await admin.post(`/admin/students/${c.user.id}/grants`, { plan: "bds-all-access-pro", days: 30 });

    const testId = cat.year2.lessons.test.id;
    const startA = await a.post(`/tests/${testId}/attempts`);
    assert.equal(startA.status, 201);
    assert.equal(startA.body.questions.length, 4);
    const ids = startA.body.questions.map((q) => q.id);
    // 3 right, 1 wrong → (3 - 0.25) / 4 = 68.75% → 69
    const submitA = await a.put(`/tests/${testId}/attempts/${startA.body.attemptId}`, {
      answers: { [ids[0]]: 0, [ids[1]]: 1, [ids[2]]: 2, [ids[3]]: 0 },
    });
    assert.equal(submitA.body.score, 69);
    assert.equal(submitA.body.review[3].answerIndex, 3);
    assert.equal((await a.put(`/tests/${testId}/attempts/${startA.body.attemptId}`, { answers: {} })).status, 409);

    const startB = await b.post(`/tests/${testId}/attempts`);
    await b.put(`/tests/${testId}/attempts/${startB.body.attemptId}`, { answers: { [ids[0]]: 0, [ids[1]]: 1, [ids[2]]: 2, [ids[3]]: 3 } });

    const board = await a.get(`/tests/${testId}/leaderboard`);
    assert.deepEqual(board.body.top.map((r) => [r.rank, r.name, r.score]), [
      [1, "Nikhil V.", 100],
      [2, "You", 69],
    ]);
  });
});

describe("admin portal", () => {
  test("students can't reach admin APIs; roles limit what each admin can do", async () => {
    const student = await signUp(t, { email: "nosy@test.dev" });
    assert.equal((await student.get("/admin/dashboard")).status, 403);

    const content = await adminClient(t, { email: "content@test.dev", adminRole: "content" });
    assert.equal((await content.get("/admin/content/courses")).status, 200);
    assert.equal((await content.get("/admin/students")).status, 403);
    assert.equal((await content.get("/admin/plans")).status, 403);
  });

  test("grant, suspend and audit", async () => {
    const admin = await adminClient(t);
    const s = await signUp(t, { email: "granted@test.dev", bdsYear: 1 });

    const search = await admin.get("/admin/students?q=granted");
    assert.equal(search.body.total, 1);

    const grant = await admin.post(`/admin/students/${s.user.id}/grants`, { plan: "bds-foundation", days: 7, note: "Scholarship" });
    assert.equal(grant.status, 201);
    assert.equal(grant.body.entitlement.bdsYear, 1);
    assert.equal((await s.get(`/lessons/${cat.year1.lessons.paidVideo.id}`)).status, 200);

    await admin.patch(`/admin/students/${s.user.id}`, { status: "suspended" });
    assert.equal((await s.get("/auth/me")).body.user, null); // sessions ended immediately

    const logs = await t.db.select().from(auditLogs).where(and(eq(auditLogs.entityId, s.user.id)));
    assert.deepEqual(logs.map((l) => l.action).sort(), ["entitlement.grant", "student.update"]);
  });

  test("content editing: create a lesson, replace its questions, students see it", async () => {
    const admin = await adminClient(t, { email: "content@test.dev", adminRole: "content" });
    const tree = await admin.get(`/admin/content/courses/${cat.year2.course.id}/tree`);
    const chapterId = tree.body.subjects[0].chapters[0].id;

    const created = await admin.post("/admin/content/lessons", { chapterId, type: "mcq_set", title: "New practice set", isFree: true });
    assert.equal(created.status, 201);
    const bad = await admin.put(`/admin/content/lessons/${created.body.lesson.id}/questions`, [{ stem: "x", options: ["a", "b"], answerIndex: 5 }]);
    assert.equal(bad.status, 422);
    const saved = await admin.put(`/admin/content/lessons/${created.body.lesson.id}/questions`, [
      { stem: "What is 2 + 2?", options: ["3", "4"], answerIndex: 1, explanation: "Arithmetic" },
    ]);
    assert.equal(saved.body.questions.length, 1);

    const s = await signUp(t, { email: "reader@test.dev" });
    const lesson = await s.get(`/lessons/${created.body.lesson.id}`);
    assert.equal(lesson.body.questions[0].stem, "What is 2 + 2?");
  });

  test("partial updates leave fields that weren't sent untouched", async () => {
    const admin = await adminClient(t);
    const lessonId = cat.year2.lessons.paidVideo.id;
    await admin.patch(`/admin/content/lessons/${lessonId}`, { published: false, summary: "Keep me" });
    const toggled = await admin.patch(`/admin/content/lessons/${lessonId}`, { isFree: true });
    assert.equal(toggled.body.lesson.isFree, true);
    assert.equal(toggled.body.lesson.published, false);
    assert.equal(toggled.body.lesson.summary, "Keep me");
    await admin.patch(`/admin/content/lessons/${lessonId}`, { isFree: false, published: true, summary: "" });

    const plan = await admin.patch(`/admin/plans/${cat.plans.pro.id}`, { popular: true, features: ["A", "B"] });
    const repriced = await admin.patch(`/admin/plans/${cat.plans.pro.id}`, { priceMonthly: 99900 });
    assert.equal(repriced.body.plan.popular, true);
    assert.deepEqual(repriced.body.plan.features, ["A", "B"]);
    assert.equal(repriced.body.plan.active, plan.body.plan.active);
    await admin.patch(`/admin/plans/${cat.plans.pro.id}`, { priceMonthly: 89900, popular: false, features: [] });

    const course = await admin.patch(`/admin/content/courses/${cat.year2.course.id}`, { title: "2nd year BDS" });
    assert.equal(course.body.course.published, true);
  });

  test("dashboard numbers add up", async () => {
    const admin = await adminClient(t);
    const res = await admin.get("/admin/dashboard");
    assert.equal(res.status, 200);
    assert.ok(res.body.kpis.students >= 10);
    assert.ok(res.body.kpis.paidStudents >= 3);
    assert.equal(res.body.signups.length, 30);
    assert.ok(res.body.kpis.revenueTotal >= 59900 + 89900 * 2);
  });
});

test("ORIGIN constant matches the app config used in tests", () => {
  assert.equal(ORIGIN, "http://localhost:5173");
});
