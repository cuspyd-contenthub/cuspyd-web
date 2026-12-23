import express from "express";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { parse } from "../../lib/http.js";
import { requirePermission } from "../../middleware/auth.js";

const RANGES = { "7d": 7, "30d": 30, "90d": 90, "365d": 365 };

/**
 * Management analytics for a date range, each figure compared with the
 * previous range of the same length. Track filter narrows everything to BDS
 * (optionally one year) or MDS students.
 */
export function analyticsRoutes({ db }) {
  const router = express.Router();
  router.use(requirePermission("analytics.view"));

  router.get("/", async (req, res) => {
    const q = parse(
      z.object({
        range: z.enum(Object.keys(RANGES)).default("30d"),
        track: z.enum(["bds", "mds"]).optional(),
        bdsYear: z.coerce.number().int().min(1).max(4).optional(),
      }),
      req.query,
    );
    const days = RANGES[q.range];
    const to = new Date();
    const from = new Date(to.getTime() - days * 86_400_000);
    const prevFrom = new Date(from.getTime() - days * 86_400_000);

    // Student filter as a SQL fragment on alias `u`.
    const studentWhere = sql`u.role = 'student'
      ${q.track ? sql`AND u.track = ${q.track}` : sql``}
      ${q.track === "bds" && q.bdsYear ? sql`AND u.bds_year = ${q.bdsYear}` : sql``}`;

    const one = async (query) => (await db.execute(query)).rows[0];
    const many = async (query) => (await db.execute(query)).rows;

    const periodKpis = (a, b) => one(sql`
      SELECT
        (SELECT count(*) FROM users u WHERE ${studentWhere} AND u.created_at >= ${a} AND u.created_at < ${b})::int AS signups,
        (SELECT coalesce(sum(o.amount),0) FROM orders o JOIN users u ON u.id = o.user_id
          WHERE ${studentWhere} AND o.status = 'paid' AND o.paid_at >= ${a} AND o.paid_at < ${b})::bigint AS revenue,
        (SELECT count(*) FROM orders o JOIN users u ON u.id = o.user_id
          WHERE ${studentWhere} AND o.status = 'paid' AND o.paid_at >= ${a} AND o.paid_at < ${b})::int AS paid_orders,
        (SELECT count(DISTINCT o.user_id) FROM orders o JOIN users u ON u.id = o.user_id
          WHERE ${studentWhere} AND o.status = 'paid' AND o.paid_at >= ${a} AND o.paid_at < ${b})::int AS paying_students,
        (SELECT count(DISTINCT x.user_id) FROM (
            SELECT user_id, created_at AS t FROM question_attempts
            UNION ALL SELECT user_id, updated_at FROM lesson_progress
            UNION ALL SELECT user_id, submitted_at FROM test_attempts WHERE submitted_at IS NOT NULL
          ) x JOIN users u ON u.id = x.user_id WHERE ${studentWhere} AND x.t >= ${a} AND x.t < ${b})::int AS active_learners,
        (SELECT count(*) FROM lesson_progress lp JOIN users u ON u.id = lp.user_id
          WHERE ${studentWhere} AND lp.completed_at >= ${a} AND lp.completed_at < ${b})::int AS lessons_completed,
        (SELECT count(*) FROM question_attempts qa JOIN users u ON u.id = qa.user_id
          WHERE ${studentWhere} AND qa.created_at >= ${a} AND qa.created_at < ${b})::int AS mcqs_answered,
        (SELECT round(100.0 * avg(CASE WHEN qa.correct THEN 1 ELSE 0 END))::int FROM question_attempts qa JOIN users u ON u.id = qa.user_id
          WHERE ${studentWhere} AND qa.created_at >= ${a} AND qa.created_at < ${b}) AS mcq_accuracy`);

    const [current, previous, totals, series, revenueByPlan, revenueByTrack, studentsByTrack, funnel, expiring, topLessons, weakSubjects, tests] =
      await Promise.all([
        periodKpis(from, to),
        periodKpis(prevFrom, from),
        one(sql`
          SELECT
            (SELECT count(*) FROM users u WHERE ${studentWhere})::int AS students,
            (SELECT count(DISTINCT e.user_id) FROM entitlements e JOIN users u ON u.id = e.user_id
              WHERE ${studentWhere} AND e.status = 'active' AND e.starts_at <= now() AND e.ends_at > now())::int AS paid_students`),
        many(sql`
          SELECT to_char(d, 'YYYY-MM-DD') AS day,
            (SELECT count(*) FROM users u WHERE ${studentWhere} AND u.created_at::date = d::date)::int AS signups,
            (SELECT coalesce(sum(o.amount),0) FROM orders o JOIN users u ON u.id = o.user_id
              WHERE ${studentWhere} AND o.status = 'paid' AND o.paid_at::date = d::date)::bigint AS revenue,
            (SELECT count(DISTINCT x.user_id) FROM (
                SELECT user_id, created_at AS t FROM question_attempts
                UNION ALL SELECT user_id, updated_at FROM lesson_progress
              ) x JOIN users u ON u.id = x.user_id WHERE ${studentWhere} AND x.t::date = d::date)::int AS active
          FROM generate_series(${from}::date, ${to}::date, interval '1 day') d ORDER BY d`),
        many(sql`
          SELECT p.name AS label, coalesce(sum(o.amount),0)::bigint AS value, count(o.id)::int AS orders
          FROM orders o JOIN plans p ON p.id = o.plan_id JOIN users u ON u.id = o.user_id
          WHERE ${studentWhere} AND o.status = 'paid' AND o.paid_at >= ${from}
          GROUP BY p.name ORDER BY value DESC`),
        many(sql`
          SELECT CASE WHEN u.track = 'mds' THEN 'NEET MDS / NExT' ELSE 'BDS year ' || u.bds_year END AS label,
            coalesce(sum(o.amount),0)::bigint AS value
          FROM orders o JOIN users u ON u.id = o.user_id
          WHERE ${studentWhere} AND o.status = 'paid' AND o.paid_at >= ${from}
          GROUP BY 1 ORDER BY value DESC`),
        many(sql`
          SELECT CASE WHEN u.track = 'mds' THEN 'NEET MDS / NExT' WHEN u.track = 'bds' THEN 'BDS year ' || u.bds_year ELSE 'Not set' END AS label,
            count(*)::int AS value,
            count(*) FILTER (WHERE EXISTS (SELECT 1 FROM entitlements e WHERE e.user_id = u.id AND e.status = 'active' AND e.starts_at <= now() AND e.ends_at > now()))::int AS paid
          FROM users u WHERE ${studentWhere} GROUP BY 1 ORDER BY 1`),
        one(sql`
          WITH cohort AS (SELECT u.id FROM users u WHERE ${studentWhere} AND u.created_at >= ${from})
          SELECT
            (SELECT count(*) FROM cohort)::int AS signed_up,
            (SELECT count(*) FROM cohort c WHERE EXISTS (SELECT 1 FROM lesson_progress lp WHERE lp.user_id = c.id)
               OR EXISTS (SELECT 1 FROM question_attempts qa WHERE qa.user_id = c.id))::int AS started_learning,
            (SELECT count(*) FROM cohort c WHERE EXISTS (SELECT 1 FROM question_attempts qa WHERE qa.user_id = c.id))::int AS practised,
            (SELECT count(*) FROM cohort c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = c.id AND o.status = 'paid'))::int AS paid`),
        many(sql`
          SELECT u.id, u.name, p.name AS plan, e.ends_at, e.source
          FROM entitlements e JOIN users u ON u.id = e.user_id JOIN plans p ON p.id = e.plan_id
          WHERE ${studentWhere} AND e.status = 'active' AND e.ends_at > now() AND e.ends_at <= now() + interval '14 days'
            AND NOT EXISTS (SELECT 1 FROM entitlements e2 WHERE e2.user_id = e.user_id AND e2.plan_id = e.plan_id AND e2.status = 'active' AND e2.ends_at > e.ends_at)
          ORDER BY e.ends_at LIMIT 10`),
        many(sql`
          SELECT l.id, l.title, l.type, c.title AS course,
            count(*) FILTER (WHERE lp.completed_at IS NOT NULL)::int AS completions,
            count(*)::int AS learners
          FROM lesson_progress lp JOIN users u ON u.id = lp.user_id
          JOIN lessons l ON l.id = lp.lesson_id JOIN chapters ch ON ch.id = l.chapter_id
          JOIN subjects s ON s.id = ch.subject_id JOIN courses c ON c.id = s.course_id
          WHERE ${studentWhere} AND lp.updated_at >= ${from}
          GROUP BY l.id, l.title, l.type, c.title ORDER BY learners DESC, completions DESC LIMIT 8`),
        many(sql`
          SELECT s.title AS subject, c.title AS course, count(*)::int AS answers,
            round(100.0 * avg(CASE WHEN qa.correct THEN 1 ELSE 0 END))::int AS accuracy
          FROM question_attempts qa JOIN users u ON u.id = qa.user_id
          JOIN questions qn ON qn.id = qa.question_id JOIN lessons l ON l.id = qn.lesson_id
          JOIN chapters ch ON ch.id = l.chapter_id JOIN subjects s ON s.id = ch.subject_id JOIN courses c ON c.id = s.course_id
          WHERE ${studentWhere} AND qa.created_at >= ${from}
          GROUP BY s.title, c.title HAVING count(*) >= 3 ORDER BY accuracy ASC LIMIT 6`),
        one(sql`
          SELECT count(*)::int AS attempts, round(avg(t.score))::int AS avg_score
          FROM test_attempts t JOIN users u ON u.id = t.user_id
          WHERE ${studentWhere} AND t.submitted_at >= ${from}`),
      ]);

    const n = (v) => (v == null ? null : Number(v));
    const kpis = (row) => ({
      signups: n(row.signups),
      revenue: n(row.revenue),
      paidOrders: n(row.paid_orders),
      payingStudents: n(row.paying_students),
      activeLearners: n(row.active_learners),
      lessonsCompleted: n(row.lessons_completed),
      mcqsAnswered: n(row.mcqs_answered),
      mcqAccuracy: n(row.mcq_accuracy),
      arppu: n(row.paying_students) ? Math.round(n(row.revenue) / n(row.paying_students)) : 0,
    });

    res.json({
      range: { key: q.range, from, to, days },
      current: kpis(current),
      previous: kpis(previous),
      totals: {
        students: totals.students,
        paidStudents: totals.paid_students,
        paidShare: totals.students ? Math.round((totals.paid_students / totals.students) * 1000) / 10 : 0,
      },
      series: series.map((r) => ({ day: r.day, signups: r.signups, revenue: n(r.revenue), active: r.active })),
      revenueByPlan: revenueByPlan.map((r) => ({ label: r.label, value: n(r.value), orders: r.orders })),
      revenueByTrack: revenueByTrack.map((r) => ({ label: r.label, value: n(r.value) })),
      studentsByTrack: studentsByTrack.map((r) => ({ label: r.label, value: r.value, paid: r.paid })),
      funnel: [
        { label: "Signed up", value: funnel.signed_up },
        { label: "Started learning", value: funnel.started_learning },
        { label: "Practised MCQs", value: funnel.practised },
        { label: "Paid", value: funnel.paid },
      ],
      expiringSoon: expiring.map((r) => ({ studentId: r.id, name: r.name, plan: r.plan, endsAt: r.ends_at, source: r.source })),
      topLessons,
      weakSubjects,
      tests: { attempts: tests.attempts, avgScore: tests.avg_score },
    });
  });

  return router;
}
