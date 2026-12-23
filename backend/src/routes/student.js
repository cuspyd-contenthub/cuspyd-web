import express from "express";
import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  chapters,
  courses,
  files,
  flashcards,
  lessonProgress,
  lessons,
  orders,
  plans,
  questionAttempts,
  questions,
  subjects,
  testAttempts,
  users,
} from "../db/schema.js";
import { HttpError, idParam, notFound, parse, uuidParam } from "../lib/http.js";
import { mobileNumber } from "../lib/phone.js";
import { requireUser } from "../middleware/auth.js";
import { loadAccess } from "../services/access.js";
import { getSetting } from "../services/settings.js";
import { publicPlan, publicUser } from "./serialize.js";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Every published lesson with its course/subject/chapter, in syllabus order. */
async function lessonRows(db, where) {
  return db
    .select({ lesson: lessons, chapter: chapters, subject: subjects, course: courses })
    .from(lessons)
    .innerJoin(chapters, eq(chapters.id, lessons.chapterId))
    .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
    .innerJoin(courses, eq(courses.id, subjects.courseId))
    .where(where)
    .orderBy(asc(courses.sort), asc(subjects.sort), asc(chapters.sort), asc(lessons.sort), asc(lessons.id));
}

function sortCoursesFor(user, list) {
  // Own BDS year first, then the track's courses, then the rest.
  const rank = (c) => {
    if (user.track === "bds" && c.track === "bds" && c.bdsYear === user.bdsYear) return 0;
    if (c.track === user.track) return 1;
    return 2;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || a.sort - b.sort);
}

/** Plans that would unlock these lesson type(s) in this course for this user — shown on the paywall. */
async function plansUnlocking(db, user, course, lessonTypes) {
  const types = [].concat(lessonTypes);
  const active = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sort));
  return active
    .filter((p) => {
      if (!types.every((type) => p.unlocks.includes(type))) return false;
      if (course.track === "mds") return p.coversMds;
      if (p.bdsCoverage === "all") return true;
      return p.bdsCoverage === "own_year" && user.bdsYear === course.bdsYear;
    })
    .map(publicPlan);
}

export function studentRoutes({ db, storage, sessionService }) {
  const router = express.Router();
  router.use(requireUser);

  async function completedLessonIds(userId) {
    const rows = await db
      .select({ lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), isNotNull(lessonProgress.completedAt)));
    return new Set(rows.map((r) => r.lessonId));
  }

  async function courseSummaries(user, access) {
    const rows = await lessonRows(db, and(eq(lessons.published, true), eq(courses.published, true)));
    const done = await completedLessonIds(user.id);
    const byCourse = new Map();
    for (const { lesson, course } of rows) {
      if (!access.canSeeCourse(course)) continue;
      const s = byCourse.get(course.id) ?? { course, total: 0, open: 0, free: 0, completed: 0 };
      s.total += 1;
      if (lesson.isFree) s.free += 1;
      if (access.canOpen(course, lesson)) s.open += 1;
      if (done.has(lesson.id)) s.completed += 1;
      byCourse.set(course.id, s);
    }
    return sortCoursesFor(
      user,
      [...byCourse.values()].map((s) => s.course),
    ).map((c) => {
      const s = byCourse.get(c.id);
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        track: c.track,
        bdsYear: c.bdsYear,
        lessonCount: s.total,
        openCount: s.open,
        freeCount: s.free,
        completedCount: s.completed,
        unlocked: s.open === s.total,
      };
    });
  }

  async function freeMcqsLeft(user, access, tx = db) {
    if (access.isPaid || user.role === "admin") return null;
    const limit = await getSetting(db, "freeDailyMcqLimit");
    const [{ n }] = await tx
      .select({ n: count() })
      .from(questionAttempts)
      .where(and(eq(questionAttempts.userId, user.id), gte(questionAttempts.createdAt, startOfToday())));
    return Math.max(0, limit - n);
  }

  /** Loads a lesson the user may see; throws 404 if hidden, 402 if locked. */
  async function openLesson(user, lessonId, { allowLocked = false } = {}) {
    const [row] = await lessonRows(db, eq(lessons.id, lessonId));
    if (!row) throw notFound("Lesson not found");
    const access = await loadAccess(db, user);
    if (!access.canSeeCourse(row.course) || (!row.lesson.published && user.role !== "admin")) {
      throw notFound("Lesson not found");
    }
    const locked = !access.canOpen(row.course, row.lesson);
    if (locked && !allowLocked) {
      throw new HttpError(402, "This lesson is part of a paid plan", {
        code: "locked",
        lesson: { id: row.lesson.id, title: row.lesson.title, type: row.lesson.type },
        course: { slug: row.course.slug, title: row.course.title },
        plans: await plansUnlocking(db, user, row.course, row.lesson.type),
      });
    }
    return { ...row, access, locked };
  }

  // ------------------------------------------------------------- dashboard

  /** Consecutive days (ending today, or yesterday if nothing yet today) with any study activity. */
  async function streakDays(userId) {
    const { rows } = await db.execute(sql`
      SELECT DISTINCT d::date AS day FROM (
        SELECT created_at AS d FROM ${questionAttempts} WHERE user_id = ${userId} AND created_at > now() - interval '120 days'
        UNION ALL SELECT updated_at FROM ${lessonProgress} WHERE user_id = ${userId} AND updated_at > now() - interval '120 days'
        UNION ALL SELECT submitted_at FROM ${testAttempts} WHERE user_id = ${userId} AND submitted_at > now() - interval '120 days'
      ) t ORDER BY day DESC`);
    // Local (APP_TIMEZONE) calendar days, matching Postgres's ::date in the same timezone.
    const key = (d) => new Date(d).toLocaleDateString("en-CA");
    const days = new Set(rows.map((r) => key(r.day)));
    const cursor = new Date();
    if (!days.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (days.has(key(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  /** First open, unfinished lesson in a course, in syllabus order. */
  async function nextUpIn(course, access, done) {
    if (!course) return null;
    const rows = await lessonRows(db, and(eq(courses.id, course.id), eq(lessons.published, true)));
    const next = rows.find(({ lesson, course: c }) => access.canOpen(c, lesson) && !done.has(lesson.id));
    return next ? { lessonId: next.lesson.id, title: next.lesson.title, type: next.lesson.type, courseTitle: next.course.title, chapter: next.chapter.title } : null;
  }

  router.get("/me/dashboard", async (req, res) => {
    const user = req.user;
    const access = await loadAccess(db, user);
    const [courseList, stats, recent, testsTaken, mcqsLeft] = await Promise.all([
      courseSummaries(user, access),
      db
        .select({
          answered: count(),
          correct: sql`count(*) filter (where ${questionAttempts.correct})`.mapWith(Number),
        })
        .from(questionAttempts)
        .where(eq(questionAttempts.userId, user.id)),
      db
        .select({ progress: lessonProgress, lesson: lessons, course: courses })
        .from(lessonProgress)
        .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
        .innerJoin(chapters, eq(chapters.id, lessons.chapterId))
        .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
        .innerJoin(courses, eq(courses.id, subjects.courseId))
        .where(and(eq(lessonProgress.userId, user.id), isNull(lessonProgress.completedAt)))
        .orderBy(desc(lessonProgress.updatedAt))
        .limit(4),
      db
        .select({ n: count() })
        .from(testAttempts)
        .where(and(eq(testAttempts.userId, user.id), isNotNull(testAttempts.submittedAt))),
      freeMcqsLeft(user, access),
    ]);
    const [[{ today }], streak, done] = await Promise.all([
      db
        .select({ today: count() })
        .from(questionAttempts)
        .where(and(eq(questionAttempts.userId, user.id), gte(questionAttempts.createdAt, startOfToday()))),
      streakDays(user.id),
      completedLessonIds(user.id),
    ]);
    const nextUp = await nextUpIn(courseList[0], access, done);

    res.json({
      user: publicUser(user),
      plans: access.active.map(({ entitlement, plan }) => ({
        name: plan.name,
        slug: plan.slug,
        bdsYear: entitlement.bdsYear,
        endsAt: entitlement.endsAt,
        source: entitlement.source,
      })),
      isPaid: access.isPaid,
      freeMcqsLeftToday: mcqsLeft,
      today: { mcqsAnswered: today, goal: 20 },
      streakDays: streak,
      nextUp,
      stats: {
        lessonsCompleted: courseList.reduce((sum, c) => sum + c.completedCount, 0),
        mcqsAnswered: stats[0].answered,
        mcqAccuracy: stats[0].answered ? Math.round((stats[0].correct / stats[0].answered) * 100) : null,
        testsTaken: testsTaken[0].n,
      },
      continueLearning: recent.map(({ lesson, course, progress }) => ({
        lessonId: lesson.id,
        title: lesson.title,
        type: lesson.type,
        courseTitle: course.title,
        positionSec: progress.positionSec,
      })),
      courses: courseList,
    });
  });

  // ------------------------------------------------------------- courses

  router.get("/courses", async (req, res) => {
    const access = await loadAccess(db, req.user);
    res.json({ courses: await courseSummaries(req.user, access) });
  });

  router.get("/courses/:slug", async (req, res) => {
    const user = req.user;
    const [course] = await db.select().from(courses).where(eq(courses.slug, req.params.slug));
    const access = await loadAccess(db, user);
    if (!course || !access.canSeeCourse(course)) throw notFound("Course not found");

    const rows = await lessonRows(
      db,
      user.role === "admin" ? eq(courses.id, course.id) : and(eq(courses.id, course.id), eq(lessons.published, true)),
    );
    const done = await completedLessonIds(user.id);
    const subjectsOut = [];
    const subjectMap = new Map();
    const chapterMap = new Map();

    // Include empty subjects/chapters too, so the syllabus shows what's coming.
    const subjectRows = await db.select().from(subjects).where(eq(subjects.courseId, course.id)).orderBy(asc(subjects.sort), asc(subjects.id));
    const chapterRows = subjectRows.length
      ? await db
          .select()
          .from(chapters)
          .where(inArray(chapters.subjectId, subjectRows.map((s) => s.id)))
          .orderBy(asc(chapters.sort), asc(chapters.id))
      : [];
    for (const s of subjectRows) {
      const entry = { id: s.id, title: s.title, chapters: [] };
      subjectMap.set(s.id, entry);
      subjectsOut.push(entry);
    }
    for (const c of chapterRows) {
      const entry = { id: c.id, title: c.title, lessons: [] };
      chapterMap.set(c.id, entry);
      subjectMap.get(c.subjectId).chapters.push(entry);
    }
    for (const { lesson } of rows) {
      chapterMap.get(lesson.chapterId).lessons.push({
        id: lesson.id,
        type: lesson.type,
        title: lesson.title,
        summary: lesson.summary,
        isFree: lesson.isFree,
        locked: !access.canOpen(course, lesson),
        completed: done.has(lesson.id),
        durationSec: lesson.data?.durationSec ?? null,
      });
    }

    const lessonsAll = rows.map((r) => r.lesson);
    res.json({
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        track: course.track,
        bdsYear: course.bdsYear,
        lessonCount: lessonsAll.length,
        completedCount: lessonsAll.filter((l) => done.has(l.id)).length,
      },
      subjects: subjectsOut,
      plans: lessonsAll.some((l) => !access.canOpen(course, l))
        ? await plansUnlocking(db, user, course, [...new Set(lessonsAll.filter((l) => !access.canOpen(course, l)).map((l) => l.type))])
        : [],
    });
  });

  // ------------------------------------------------------------- lessons

  router.get("/lessons/:id", async (req, res) => {
    const id = parse(idParam, req.params.id);
    const { lesson, chapter, subject, course, access } = await openLesson(req.user, id);

    const siblings = await lessonRows(
      db,
      req.user.role === "admin" ? eq(courses.id, course.id) : and(eq(courses.id, course.id), eq(lessons.published, true)),
    );
    const idx = siblings.findIndex((r) => r.lesson.id === lesson.id);
    const neighbour = (r) =>
      r ? { id: r.lesson.id, title: r.lesson.title, type: r.lesson.type, locked: !access.canOpen(r.course, r.lesson) } : null;

    const [progress] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, req.user.id), eq(lessonProgress.lessonId, lesson.id)));

    const body = {
      lesson: {
        id: lesson.id,
        type: lesson.type,
        title: lesson.title,
        summary: lesson.summary,
        isFree: lesson.isFree,
      },
      course: { slug: course.slug, title: course.title },
      subject: { id: subject.id, title: subject.title },
      chapter: { id: chapter.id, title: chapter.title },
      prev: neighbour(siblings[idx - 1]),
      next: neighbour(siblings[idx + 1]),
      progress: { positionSec: progress?.positionSec ?? 0, completed: Boolean(progress?.completedAt) },
    };

    if (lesson.type === "video") {
      body.video = {
        provider: lesson.data.provider ?? "url",
        url: lesson.data.url,
        durationSec: lesson.data.durationSec ?? null,
      };
    } else if (lesson.type === "notes") {
      body.notes = {
        fileUrl: lesson.data.fileId ? `/api/files/${lesson.data.fileId}` : null,
        pages: lesson.data.pages ?? null,
      };
    } else if (lesson.type === "mcq_set") {
      const qs = await db.select().from(questions).where(eq(questions.lessonId, lesson.id)).orderBy(asc(questions.sort), asc(questions.id));
      body.questions = qs.map((q) => ({ id: q.id, stem: q.stem, options: q.options }));
      body.freeMcqsLeftToday = await freeMcqsLeft(req.user, access);
    } else if (lesson.type === "flashcards") {
      const cards = await db.select().from(flashcards).where(eq(flashcards.lessonId, lesson.id)).orderBy(asc(flashcards.sort), asc(flashcards.id));
      body.cards = cards.map((c) => ({ id: c.id, front: c.front, backTitle: c.backTitle, backPoints: c.backPoints }));
    } else if (lesson.type === "test") {
      const [{ n }] = await db.select({ n: count() }).from(questions).where(eq(questions.lessonId, lesson.id));
      const attempts = await db
        .select()
        .from(testAttempts)
        .where(and(eq(testAttempts.userId, req.user.id), eq(testAttempts.lessonId, lesson.id), isNotNull(testAttempts.submittedAt)))
        .orderBy(desc(testAttempts.submittedAt));
      body.test = {
        durationMin: lesson.data.durationMin ?? 30,
        negativeMarks: lesson.data.negativeMarks ?? 0,
        questionCount: n,
        attempts: attempts.map((a) => ({ id: a.id, score: a.score, correct: a.correct, wrong: a.wrong, submittedAt: a.submittedAt })),
      };
    }
    res.json(body);
  });

  router.post("/lessons/:id/progress", async (req, res) => {
    const id = parse(idParam, req.params.id);
    const input = parse(
      z.object({ positionSec: z.number().int().min(0).optional(), completed: z.boolean().optional() }),
      req.body,
    );
    await openLesson(req.user, id);
    const patch = {};
    if (input.positionSec !== undefined) patch.positionSec = input.positionSec;
    if (input.completed !== undefined) patch.completedAt = input.completed ? new Date() : null;
    await db
      .insert(lessonProgress)
      .values({ userId: req.user.id, lessonId: id, ...patch })
      .onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: { ...patch, updatedAt: new Date() } });
    res.status(204).end();
  });

  // ------------------------------------------------------------- practice MCQs

  router.post("/questions/:id/answer", async (req, res) => {
    const id = parse(idParam, req.params.id);
    const { selectedIndex } = parse(z.object({ selectedIndex: z.number().int().min(0).max(9).nullable() }), req.body);
    const [question] = await db.select().from(questions).where(eq(questions.id, id));
    if (!question) throw notFound("Question not found");
    const { lesson, access } = await openLesson(req.user, question.lessonId);
    if (lesson.type !== "mcq_set") throw notFound("Question not found");

    const correct = selectedIndex === question.answerIndex;
    // Count-then-insert under a per-user lock so parallel answers can't exceed the free cap.
    const left = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${req.user.id}))`);
      const remaining = access.isPaid || req.user.role === "admin" ? null : await freeMcqsLeft(req.user, access, tx);
      if (remaining !== null && remaining <= 0) {
        throw new HttpError(402, "You've used today's free questions. Upgrade for unlimited practice.", { code: "daily_limit" });
      }
      await tx.insert(questionAttempts).values({ userId: req.user.id, questionId: id, selectedIndex, correct });
      return remaining;
    });
    res.json({
      correct,
      answerIndex: question.answerIndex,
      explanation: question.explanation,
      freeMcqsLeftToday: left === null ? null : left - 1,
    });
  });

  // ------------------------------------------------------------- tests

  const testQuestions = (lessonId) =>
    db.select().from(questions).where(eq(questions.lessonId, lessonId)).orderBy(asc(questions.sort), asc(questions.id));

  router.post("/tests/:lessonId/attempts", async (req, res) => {
    const lessonId = parse(idParam, req.params.lessonId);
    const { lesson } = await openLesson(req.user, lessonId);
    if (lesson.type !== "test") throw notFound("Test not found");
    const durationMs = (lesson.data.durationMin ?? 30) * 60 * 1000;

    // Resume an unfinished attempt that's still within time.
    const [open] = await db
      .select()
      .from(testAttempts)
      .where(and(eq(testAttempts.userId, req.user.id), eq(testAttempts.lessonId, lessonId), isNull(testAttempts.submittedAt)))
      .orderBy(desc(testAttempts.startedAt))
      .limit(1);
    const attempt =
      open && Date.now() - open.startedAt.getTime() < durationMs
        ? open
        : (await db.insert(testAttempts).values({ userId: req.user.id, lessonId }).returning())[0];

    const qs = await testQuestions(lessonId);
    res.status(201).json({
      attemptId: attempt.id,
      startedAt: attempt.startedAt,
      endsAt: new Date(attempt.startedAt.getTime() + durationMs),
      answers: attempt.answers,
      questions: qs.map((q) => ({ id: q.id, stem: q.stem, options: q.options })),
    });
  });

  router.put("/tests/:lessonId/attempts/:attemptId", async (req, res) => {
    const lessonId = parse(idParam, req.params.lessonId);
    const attemptId = parse(uuidParam, req.params.attemptId);
    const { answers: submitted } = parse(z.object({ answers: z.record(z.string().max(12), z.number().int().min(0).max(9)) }), req.body);
    const { lesson } = await openLesson(req.user, lessonId);

    const [attempt] = await db
      .select()
      .from(testAttempts)
      .where(and(eq(testAttempts.id, attemptId), eq(testAttempts.userId, req.user.id), eq(testAttempts.lessonId, lessonId)));
    if (!attempt) throw notFound("Attempt not found");
    if (attempt.submittedAt) throw new HttpError(409, "This attempt was already submitted");

    // The timer is enforced here, not just in the browser (60 s grace for slow networks).
    const deadline = attempt.startedAt.getTime() + (lesson.data.durationMin ?? 30) * 60 * 1000 + 60 * 1000;
    const late = Date.now() > deadline;

    const qs = await testQuestions(lessonId);
    // Keep only answers to this test's questions (and none at all if submitted after time).
    const answers = late ? {} : Object.fromEntries(qs.filter((q) => submitted[q.id] !== undefined && submitted[q.id] < q.options.length).map((q) => [q.id, submitted[q.id]]));
    const negative = Number(lesson.data.negativeMarks ?? 0);
    let correct = 0;
    let wrong = 0;
    const review = qs.map((q) => {
      const selected = answers[q.id] ?? null;
      const isCorrect = selected === q.answerIndex;
      if (selected !== null) isCorrect ? correct++ : wrong++;
      return { id: q.id, stem: q.stem, options: q.options, selectedIndex: selected, answerIndex: q.answerIndex, explanation: q.explanation, correct: isCorrect };
    });
    const score = qs.length ? Math.max(0, Math.round(((correct - wrong * negative) / qs.length) * 100)) : 0;

    await db
      .update(testAttempts)
      .set({ answers, correct, wrong, score, submittedAt: new Date() })
      .where(eq(testAttempts.id, attempt.id));
    res.json({ score, correct, wrong, unanswered: qs.length - correct - wrong, total: qs.length, review, late });
  });

  router.get("/tests/:lessonId/leaderboard", async (req, res) => {
    const lessonId = parse(idParam, req.params.lessonId);
    await openLesson(req.user, lessonId);
    // Each student's FIRST submitted attempt (retakes can't game the ranking, since
    // answers are revealed after submitting); ties broken by who finished first.
    const rows = await db.execute(sql`
      SELECT DISTINCT ON (a.user_id) a.user_id, a.score, a.submitted_at, u.name
      FROM ${testAttempts} a JOIN ${users} u ON u.id = a.user_id
      WHERE a.lesson_id = ${lessonId} AND a.submitted_at IS NOT NULL
      ORDER BY a.user_id, a.submitted_at ASC
    `);
    const ranked = rows.rows
      .sort((a, b) => b.score - a.score || new Date(a.submitted_at) - new Date(b.submitted_at))
      .map((r, i) => {
        const [first, ...rest] = r.name.trim().split(/\s+/);
        const display = r.user_id === req.user.id ? "You" : `${first}${rest.length ? ` ${rest.at(-1)[0]}.` : ""}`;
        return { rank: i + 1, name: display, score: r.score, isYou: r.user_id === req.user.id };
      });
    res.json({ top: ranked.slice(0, 20), you: ranked.find((r) => r.isYou) ?? null, participants: ranked.length });
  });

  // ------------------------------------------------------------- files

  router.get("/files/:id", async (req, res) => {
    const id = parse(uuidParam, req.params.id);
    const [file] = await db.select().from(files).where(eq(files.id, id));
    if (!file) throw notFound("File not found");

    if (req.user.role !== "admin") {
      const usedBy = await lessonRows(db, and(eq(lessons.type, "notes"), sql`${lessons.data}->>'fileId' = ${id}`));
      const access = await loadAccess(db, req.user);
      if (!usedBy.some((r) => access.canOpen(r.course, r.lesson))) {
        throw new HttpError(402, "This file is part of a paid plan", { code: "locked" });
      }
    }
    res.set({
      "Content-Type": file.mime,
      "Content-Length": file.size,
      "Content-Disposition": `inline; filename="${file.originalName.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
      "Cache-Control": "private, max-age=3600",
    });
    storage.stream(file.storageKey).on("error", () => res.destroy()).pipe(res);
  });

  // ------------------------------------------------------------- account

  router.patch("/me/profile", async (req, res) => {
    const input = parse(
      z.object({
        name: z.string().trim().min(1).max(120).optional(),
        phone: mobileNumber.optional(),
      }),
      req.body,
    );
    const [user] = await db.update(users).set(input).where(eq(users.id, req.user.id)).returning();
    res.json({ user: publicUser({ ...user, adminRole: req.user.adminRole, roleName: req.user.roleName, permissions: req.user.permissions }) });
  });

  router.get("/me/orders", async (req, res) => {
    const rows = await db
      .select({ order: orders, plan: plans })
      .from(orders)
      .innerJoin(plans, eq(plans.id, orders.planId))
      .where(eq(orders.userId, req.user.id))
      .orderBy(desc(orders.createdAt));
    res.json({
      orders: rows.map(({ order, plan }) => ({
        id: order.id,
        planName: plan.name,
        billing: order.billing,
        amount: order.amount,
        status: order.status,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
      })),
    });
  });

  router.get("/me/sessions", async (req, res) => {
    const list = await sessionService.listForUser(req.user.id);
    res.json({ sessions: list.map((s) => ({ ...s, current: s.id === req.session.id })) });
  });

  router.delete("/me/sessions", async (req, res) => {
    // Log out everywhere else; keep this session.
    const list = await sessionService.listForUser(req.user.id);
    await Promise.all(list.filter((s) => s.id !== req.session.id).map((s) => sessionService.revoke(s.id)));
    res.status(204).end();
  });

  return router;
}
