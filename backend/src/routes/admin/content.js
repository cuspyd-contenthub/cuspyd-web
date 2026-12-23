import path from "node:path";
import express from "express";
import multer from "multer";
import { and, asc, count, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { chapters, courses, files, flashcards, lessons, questions, subjects } from "../../db/schema.js";
import { audit } from "../../lib/audit.js";
import { HttpError, badRequest, conflict, idParam, notFound, parse, patchOf } from "../../lib/http.js";
import { requirePermission } from "../../middleware/auth.js";
import { removeIfOrphan } from "../../services/files.js";

const title = z.string().trim().min(1, "Title is required").max(200);
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes");

const courseInput = z.object({
  slug,
  title,
  description: z.string().trim().max(2000).default(""),
  track: z.enum(["bds", "mds"]),
  bdsYear: z.number().int().min(1).max(4).nullish(),
  published: z.boolean().default(true),
});

/** Type-specific lesson fields (lessons.data). */
/** Video hosts allowed per provider (https only). VIDEO_CDN_HOSTS adds hosts for direct files. */
const VIDEO_HOSTS = {
  youtube: [/(^|\.)youtube\.com$/, /^youtu\.be$/, /(^|\.)youtube-nocookie\.com$/],
  vimeo: [/(^|\.)vimeo\.com$/],
  bunny: [/(^|\.)mediadelivery\.net$/, /(^|\.)b-cdn\.net$/],
  url: (process.env.VIDEO_CDN_HOSTS ?? "interactive-examples.mdn.mozilla.net")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean)
    .map((h) => new RegExp(`(^|\\.)${h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`)),
};
const videoData = z
  .object({
    provider: z.enum(["youtube", "vimeo", "bunny", "url"]).default("url"),
    url: z.url("Enter the video's embed or share URL"),
    durationSec: z.number().int().min(0).nullish(),
  })
  .superRefine((v, ctx) => {
    let u;
    try {
      u = new URL(v.url);
    } catch {
      return;
    }
    if (u.protocol !== "https:") ctx.addIssue({ code: "custom", path: ["url"], message: "Use an https:// link" });
    else if (!VIDEO_HOSTS[v.provider].some((re) => re.test(u.hostname))) {
      ctx.addIssue({ code: "custom", path: ["url"], message: v.provider === "url" ? "This host isn't allowed. Add it to VIDEO_CDN_HOSTS on the server." : `That doesn't look like a ${v.provider} link` });
    }
  });

const lessonData = {
  video: videoData,
  notes: z.object({
    fileId: z.uuid("Upload a PDF first"),
    pages: z.number().int().min(1).nullish(),
  }),
  test: z.object({
    durationMin: z.number().int().min(1).max(300).default(30),
    negativeMarks: z.number().min(0).max(1).default(0),
  }),
  mcq_set: z.object({}).default({}),
  flashcards: z.object({}).default({}),
};

const lessonBase = z.object({
  title,
  summary: z.string().trim().max(1000).default(""),
  isFree: z.boolean().default(false),
  published: z.boolean().default(true),
  data: z.unknown().optional(),
});

const questionInput = z.object({
  id: z.number().int().optional(),
  stem: z.string().trim().min(1, "Question text is required").max(2000),
  options: z.array(z.string().trim().min(1, "Options can't be empty").max(500)).min(2).max(6),
  answerIndex: z.number().int().min(0),
  explanation: z.string().trim().max(4000).default(""),
}).refine((q) => q.answerIndex < q.options.length, { path: ["answerIndex"], message: "Pick the correct option" });

const flashcardInput = z.object({
  id: z.number().int().optional(),
  front: z.string().trim().min(1, "Front is required").max(1000),
  backTitle: z.string().trim().min(1, "Answer title is required").max(300),
  backPoints: z.array(z.string().trim().min(1).max(500)).max(12).default([]),
});

export function contentAdminRoutes({ db, storage, config }) {
  const router = express.Router();
  router.use((req, res, next) => requirePermission(req.method === "GET" ? "content.view" : "content.edit")(req, res, next));

  const one = async (table, id, label) => {
    const [row] = await db.select().from(table).where(eq(table.id, id));
    if (!row) throw notFound(`${label} not found`);
    return row;
  };
  const nextSort = async (table, column, value) => {
    const [{ max }] = await db.select({ max: sql`coalesce(max(${table.sort}), -1)`.mapWith(Number) }).from(table).where(eq(column, value));
    return max + 1;
  };

  // ------------------------------------------------------------- courses

  router.get("/courses", async (_req, res) => {
    const rows = await db.select().from(courses).orderBy(asc(courses.sort), asc(courses.id));
    const counts = await db
      .select({ courseId: subjects.courseId, lessons: count(lessons.id) })
      .from(subjects)
      .leftJoin(chapters, eq(chapters.subjectId, subjects.id))
      .leftJoin(lessons, eq(lessons.chapterId, chapters.id))
      .groupBy(subjects.courseId);
    res.json({
      courses: rows.map((c) => ({ ...c, lessonCount: counts.find((x) => x.courseId === c.id)?.lessons ?? 0 })),
    });
  });

  router.post("/courses", async (req, res) => {
    const input = parse(courseInput, req.body);
    if (input.track === "bds" && !input.bdsYear) throw badRequest("BDS courses need a year");
    const [exists] = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, input.slug));
    if (exists) throw conflict("That URL slug is already used");
    const [{ max }] = await db.select({ max: sql`coalesce(max(${courses.sort}), -1)`.mapWith(Number) }).from(courses);
    const [course] = await db
      .insert(courses)
      .values({ ...input, bdsYear: input.track === "bds" ? input.bdsYear : null, sort: max + 1 })
      .returning();
    await audit(db, req.user, "course.create", "course", course.id, { after: course });
    res.status(201).json({ course });
  });

  router.patch("/courses/:id", async (req, res) => {
    const before = await one(courses, parse(idParam, req.params.id), "Course");
    const input = parse(patchOf(courseInput), req.body);
    if (input.track === "mds") input.bdsYear = null;
    const [course] = await db.update(courses).set(input).where(eq(courses.id, before.id)).returning();
    await audit(db, req.user, "course.update", "course", course.id, { before, after: course });
    res.json({ course });
  });

  router.delete("/courses/:id", async (req, res) => {
    const course = await one(courses, parse(idParam, req.params.id), "Course");
    const [{ n }] = await db.select({ n: count() }).from(subjects).where(eq(subjects.courseId, course.id));
    if (n) throw conflict("Delete or move this course's subjects first");
    await db.delete(courses).where(eq(courses.id, course.id));
    await audit(db, req.user, "course.delete", "course", course.id, { before: course });
    res.status(204).end();
  });

  /** The whole syllabus of one course, including unpublished lessons. */
  router.get("/courses/:id/tree", async (req, res) => {
    const course = await one(courses, parse(idParam, req.params.id), "Course");
    const subjectRows = await db.select().from(subjects).where(eq(subjects.courseId, course.id)).orderBy(asc(subjects.sort), asc(subjects.id));
    const subjectIds = subjectRows.map((s) => s.id);
    const chapterRows = subjectIds.length
      ? await db.select().from(chapters).where(inArray(chapters.subjectId, subjectIds)).orderBy(asc(chapters.sort), asc(chapters.id))
      : [];
    const chapterIds = chapterRows.map((c) => c.id);
    const lessonRows = chapterIds.length
      ? await db.select().from(lessons).where(inArray(lessons.chapterId, chapterIds)).orderBy(asc(lessons.sort), asc(lessons.id))
      : [];
    const lessonIds = lessonRows.map((l) => l.id);
    const [qCounts, cCounts] = lessonIds.length
      ? await Promise.all([
          db.select({ id: questions.lessonId, n: count() }).from(questions).where(inArray(questions.lessonId, lessonIds)).groupBy(questions.lessonId),
          db.select({ id: flashcards.lessonId, n: count() }).from(flashcards).where(inArray(flashcards.lessonId, lessonIds)).groupBy(flashcards.lessonId),
        ])
      : [[], []];
    const itemCount = (l) =>
      l.type === "flashcards" ? (cCounts.find((x) => x.id === l.id)?.n ?? 0) : (qCounts.find((x) => x.id === l.id)?.n ?? 0);

    res.json({
      course,
      subjects: subjectRows.map((s) => ({
        ...s,
        chapters: chapterRows
          .filter((c) => c.subjectId === s.id)
          .map((c) => ({
            ...c,
            lessons: lessonRows
              .filter((l) => l.chapterId === c.id)
              .map((l) => ({ id: l.id, type: l.type, title: l.title, isFree: l.isFree, published: l.published, sort: l.sort, itemCount: itemCount(l) })),
          })),
      })),
    });
  });

  // ------------------------------------------------------------- subjects & chapters

  router.post("/subjects", async (req, res) => {
    const input = parse(z.object({ courseId: z.number().int(), title }), req.body);
    await one(courses, input.courseId, "Course");
    const [subject] = await db
      .insert(subjects)
      .values({ ...input, sort: await nextSort(subjects, subjects.courseId, input.courseId) })
      .returning();
    await audit(db, req.user, "subject.create", "subject", subject.id, { after: subject });
    res.status(201).json({ subject });
  });

  router.patch("/subjects/:id", async (req, res) => {
    const before = await one(subjects, parse(idParam, req.params.id), "Subject");
    const input = parse(z.object({ title }), req.body);
    const [subject] = await db.update(subjects).set(input).where(eq(subjects.id, before.id)).returning();
    await audit(db, req.user, "subject.update", "subject", subject.id, { before, after: subject });
    res.json({ subject });
  });

  router.delete("/subjects/:id", async (req, res) => {
    const subject = await one(subjects, parse(idParam, req.params.id), "Subject");
    const [{ n }] = await db.select({ n: count() }).from(chapters).where(eq(chapters.subjectId, subject.id));
    if (n) throw conflict("Delete this subject's chapters first");
    await db.delete(subjects).where(eq(subjects.id, subject.id));
    await audit(db, req.user, "subject.delete", "subject", subject.id, { before: subject });
    res.status(204).end();
  });

  router.post("/chapters", async (req, res) => {
    const input = parse(z.object({ subjectId: z.number().int(), title }), req.body);
    await one(subjects, input.subjectId, "Subject");
    const [chapter] = await db
      .insert(chapters)
      .values({ ...input, sort: await nextSort(chapters, chapters.subjectId, input.subjectId) })
      .returning();
    await audit(db, req.user, "chapter.create", "chapter", chapter.id, { after: chapter });
    res.status(201).json({ chapter });
  });

  router.patch("/chapters/:id", async (req, res) => {
    const before = await one(chapters, parse(idParam, req.params.id), "Chapter");
    const input = parse(z.object({ title }), req.body);
    const [chapter] = await db.update(chapters).set(input).where(eq(chapters.id, before.id)).returning();
    await audit(db, req.user, "chapter.update", "chapter", chapter.id, { before, after: chapter });
    res.json({ chapter });
  });

  router.delete("/chapters/:id", async (req, res) => {
    const chapter = await one(chapters, parse(idParam, req.params.id), "Chapter");
    const [{ n }] = await db.select({ n: count() }).from(lessons).where(eq(lessons.chapterId, chapter.id));
    if (n) throw conflict("Delete this chapter's lessons first");
    await db.delete(chapters).where(eq(chapters.id, chapter.id));
    await audit(db, req.user, "chapter.delete", "chapter", chapter.id, { before: chapter });
    res.status(204).end();
  });

  // ------------------------------------------------------------- lessons

  router.post("/lessons", async (req, res) => {
    const base = parse(lessonBase.extend({ chapterId: z.number().int(), type: z.enum(Object.keys(lessonData)) }), req.body);
    await one(chapters, base.chapterId, "Chapter");
    const data = parse(lessonData[base.type], base.data ?? {});
    const [lesson] = await db
      .insert(lessons)
      .values({ ...base, data, sort: await nextSort(lessons, lessons.chapterId, base.chapterId) })
      .returning();
    await audit(db, req.user, "lesson.create", "lesson", lesson.id, { after: lesson });
    res.status(201).json({ lesson });
  });

  router.get("/lessons/:id", async (req, res) => {
    const lesson = await one(lessons, parse(idParam, req.params.id), "Lesson");
    const [chapter] = await db.select().from(chapters).where(eq(chapters.id, lesson.chapterId));
    const [subject] = await db.select().from(subjects).where(eq(subjects.id, chapter.subjectId));
    const [course] = await db.select().from(courses).where(eq(courses.id, subject.courseId));
    const body = { lesson, chapter, subject, course };
    if (lesson.type === "mcq_set" || lesson.type === "test") {
      body.questions = await db.select().from(questions).where(eq(questions.lessonId, lesson.id)).orderBy(asc(questions.sort), asc(questions.id));
    }
    if (lesson.type === "flashcards") {
      body.cards = await db.select().from(flashcards).where(eq(flashcards.lessonId, lesson.id)).orderBy(asc(flashcards.sort), asc(flashcards.id));
    }
    if (lesson.type === "notes" && lesson.data.fileId) {
      [body.file] = await db.select().from(files).where(eq(files.id, lesson.data.fileId));
    }
    res.json(body);
  });

  router.patch("/lessons/:id", async (req, res) => {
    const before = await one(lessons, parse(idParam, req.params.id), "Lesson");
    const input = parse(patchOf(lessonBase).extend({ chapterId: z.number().int().optional() }), req.body);
    if (input.data !== undefined) input.data = parse(lessonData[before.type], input.data);
    if (input.chapterId && input.chapterId !== before.chapterId) {
      await one(chapters, input.chapterId, "Chapter");
      input.sort = await nextSort(lessons, lessons.chapterId, input.chapterId);
    }
    const [lesson] = await db.update(lessons).set(input).where(eq(lessons.id, before.id)).returning();
    // A replaced PDF is deleted once nothing else uses it.
    if (before.data?.fileId && before.data.fileId !== lesson.data?.fileId) await removeIfOrphan(db, storage, before.data.fileId);
    await audit(db, req.user, "lesson.update", "lesson", lesson.id, { before, after: lesson });
    res.json({ lesson });
  });

  router.delete("/lessons/:id", async (req, res) => {
    const lesson = await one(lessons, parse(idParam, req.params.id), "Lesson");
    await db.delete(lessons).where(eq(lessons.id, lesson.id));
    if (lesson.data?.fileId) await removeIfOrphan(db, storage, lesson.data.fileId);
    await audit(db, req.user, "lesson.delete", "lesson", lesson.id, { before: lesson });
    res.status(204).end();
  });

  /**
   * Replace a lesson's question set in one go: rows with an id are updated,
   * rows without are added, and existing questions missing from the list are deleted.
   */
  router.put("/lessons/:id/questions", async (req, res) => {
    const lesson = await one(lessons, parse(idParam, req.params.id), "Lesson");
    if (lesson.type !== "mcq_set" && lesson.type !== "test") throw badRequest("Only MCQ sets and tests have questions");
    const list = parse(z.array(questionInput).max(500), req.body);
    const saved = await db.transaction(async (tx) => {
      const keep = list.filter((q) => q.id).map((q) => q.id);
      await tx
        .delete(questions)
        .where(and(eq(questions.lessonId, lesson.id), keep.length ? notInArray(questions.id, keep) : sql`true`));
      const out = [];
      for (const [sort, q] of list.entries()) {
        const values = { stem: q.stem, options: q.options, answerIndex: q.answerIndex, explanation: q.explanation, sort };
        const [row] = q.id
          ? await tx.update(questions).set(values).where(and(eq(questions.id, q.id), eq(questions.lessonId, lesson.id))).returning()
          : await tx.insert(questions).values({ ...values, lessonId: lesson.id }).returning();
        if (!row) throw badRequest(`Question ${q.id} doesn't belong to this lesson`);
        out.push(row);
      }
      return out;
    });
    await audit(db, req.user, "lesson.questions.replace", "lesson", lesson.id, { after: { count: saved.length } });
    res.json({ questions: saved });
  });

  router.put("/lessons/:id/flashcards", async (req, res) => {
    const lesson = await one(lessons, parse(idParam, req.params.id), "Lesson");
    if (lesson.type !== "flashcards") throw badRequest("Only flashcard decks have cards");
    const list = parse(z.array(flashcardInput).max(500), req.body);
    const saved = await db.transaction(async (tx) => {
      const keep = list.filter((c) => c.id).map((c) => c.id);
      await tx
        .delete(flashcards)
        .where(and(eq(flashcards.lessonId, lesson.id), keep.length ? notInArray(flashcards.id, keep) : sql`true`));
      const out = [];
      for (const [sort, c] of list.entries()) {
        const values = { front: c.front, backTitle: c.backTitle, backPoints: c.backPoints, sort };
        const [row] = c.id
          ? await tx.update(flashcards).set(values).where(and(eq(flashcards.id, c.id), eq(flashcards.lessonId, lesson.id))).returning()
          : await tx.insert(flashcards).values({ ...values, lessonId: lesson.id }).returning();
        if (!row) throw badRequest(`Card ${c.id} doesn't belong to this lesson`);
        out.push(row);
      }
      return out;
    });
    await audit(db, req.user, "lesson.flashcards.replace", "lesson", lesson.id, { after: { count: saved.length } });
    res.json({ cards: saved });
  });

  // ------------------------------------------------------------- ordering

  const sortable = { courses, subjects, chapters, lessons };
  router.post("/reorder", async (req, res) => {
    const input = parse(z.object({ entity: z.enum(Object.keys(sortable)), ids: z.array(z.number().int()).min(1).max(1000) }), req.body);
    const table = sortable[input.entity];
    await db.transaction(async (tx) => {
      for (const [sort, id] of input.ids.entries()) await tx.update(table).set({ sort }).where(eq(table.id, id));
    });
    await audit(db, req.user, "content.reorder", input.entity, null, { after: input.ids });
    res.status(204).end();
  });

  // ------------------------------------------------------------- uploads

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
  });

  router.post("/files", (req, res, next) => {
    upload.single("file")(req, res, async (err) => {
      try {
        if (err) throw new HttpError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, err.code === "LIMIT_FILE_SIZE" ? `PDFs can be up to ${config.maxUploadMb} MB` : err.message);
        const file = req.file;
        if (!file) throw badRequest("Choose a PDF to upload");
        // Check the magic bytes, not just the browser-supplied type.
        if (file.buffer.subarray(0, 5).toString("latin1") !== "%PDF-") throw badRequest("Only PDF files can be uploaded");
        const key = await storage.put(file.buffer, ".pdf");
        const [row] = await db
          .insert(files)
          .values({
            storageKey: key,
            originalName: path.basename(file.originalname).slice(0, 200),
            mime: "application/pdf",
            size: file.size,
            uploadedBy: req.user.id,
          })
          .returning();
        await audit(db, req.user, "file.upload", "file", row.id, { after: { name: row.originalName, size: row.size } });
        res.status(201).json({ file: row });
      } catch (e) {
        next(e);
      }
    });
  });

  return router;
}
