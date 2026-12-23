import path from "node:path";
import express from "express";
import multer from "multer";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { files, siteContent, testimonials, users } from "../../db/schema.js";
import { audit } from "../../lib/audit.js";
import { HttpError, badRequest, idParam, notFound, parse, patchOf } from "../../lib/http.js";
import { requirePermission } from "../../middleware/auth.js";
import { removeIfOrphan } from "../../services/files.js";
import { avatarOf } from "../website.js";
import { ICONS, SITE_SECTIONS, mediaIdsIn, sectionByKey, sectionSchema } from "../../lib/siteSections.js";

const MAX_IMAGE_MB = 5;

/** Detect the real image type from the first bytes (never trust the browser's mime). */
function sniffImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: ".jpg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: ".png" };
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return { mime: "image/webp", ext: ".webp" };
  return null;
}

const testimonialInput = z
  .object({
    quote: z.string().trim().min(10, "Write at least a sentence").max(400, "Keep it under 400 characters"),
    name: z.string().trim().min(1, "Name is required").max(80),
    detail: z.string().trim().max(120).default(""),
    tag: z.string().trim().max(40).default(""),
    avatarFileId: z.uuid().nullish(),
    avatarUrl: z.url().refine((u) => u.startsWith("https://"), "Use an https:// image link").nullish(),
    published: z.boolean().default(true),
  })
  .strict();

const adminTestimonial = (t) => ({ ...t, avatar: avatarOf(t) });

export function websiteAdminRoutes({ db, storage }) {
  const router = express.Router();
  router.use(requirePermission("website.edit"));

  const one = async (id) => {
    const [row] = await db.select().from(testimonials).where(eq(testimonials.id, id));
    if (!row) throw notFound("Testimonial not found");
    return row;
  };
  const assertImage = async (fileId) => {
    if (!fileId) return;
    const [file] = await db.select().from(files).where(eq(files.id, fileId));
    if (!file?.public || !file.mime.startsWith("image/")) throw badRequest("Upload the photo again");
  };

  // ----------------------------------------------------------- page sections

  router.get("/sections", async (_req, res) => {
    const rows = await db
      .select({ key: siteContent.key, value: siteContent.value, updatedAt: siteContent.updatedAt, updatedBy: users.name })
      .from(siteContent)
      .leftJoin(users, eq(users.id, siteContent.updatedBy));
    res.json({
      sections: SITE_SECTIONS,
      icons: ICONS,
      saved: Object.fromEntries(rows.map((r) => [r.key, { value: r.value, updatedAt: r.updatedAt, updatedBy: r.updatedBy }])),
    });
  });

  const sectionKey = (req) => {
    if (!sectionByKey(req.params.key)) throw notFound("Unknown section");
    return req.params.key;
  };

  router.put("/sections/:key", async (req, res) => {
    const key = sectionKey(req);
    const value = parse(sectionSchema(key), req.body);
    const [before] = await db.select().from(siteContent).where(eq(siteContent.key, key));
    const [row] = await db
      .insert(siteContent)
      .values({ key, value, updatedBy: req.user.id })
      .onConflictDoUpdate({ target: siteContent.key, set: { value, updatedBy: req.user.id, updatedAt: new Date() } })
      .returning();
    // Images no longer used anywhere are deleted.
    const now = mediaIdsIn(value);
    for (const id of mediaIdsIn(before?.value)) if (!now.has(id)) await removeIfOrphan(db, storage, id);
    await audit(db, req.user, "website.update", "website", key, { before: before?.value ?? null, after: value });
    res.json({ key, value: row.value, updatedAt: row.updatedAt });
  });

  // Back to the website's built-in content.
  router.delete("/sections/:key", async (req, res) => {
    const key = sectionKey(req);
    const [before] = await db.delete(siteContent).where(eq(siteContent.key, key)).returning();
    for (const id of mediaIdsIn(before?.value)) await removeIfOrphan(db, storage, id);
    if (before) await audit(db, req.user, "website.reset", "website", key, { before: before.value });
    res.status(204).end();
  });

  // ----------------------------------------------------------- testimonials

  router.get("/testimonials", async (_req, res) => {
    const rows = await db.select().from(testimonials).orderBy(asc(testimonials.sort), asc(testimonials.id));
    res.json({ testimonials: rows.map(adminTestimonial) });
  });

  router.post("/testimonials", async (req, res) => {
    const input = parse(testimonialInput, req.body);
    await assertImage(input.avatarFileId);
    const [{ max }] = await db.select({ max: sql`coalesce(max(${testimonials.sort}), -1)`.mapWith(Number) }).from(testimonials);
    const [row] = await db.insert(testimonials).values({ ...input, sort: max + 1 }).returning();
    await audit(db, req.user, "testimonial.create", "testimonial", row.id, { after: row });
    res.status(201).json({ testimonial: adminTestimonial(row) });
  });

  router.patch("/testimonials/:id", async (req, res) => {
    const before = await one(parse(idParam, req.params.id));
    const input = parse(patchOf(testimonialInput), req.body);
    if (input.avatarFileId) await assertImage(input.avatarFileId);
    // A new upload replaces any external link.
    if (input.avatarFileId) input.avatarUrl = null;
    const [row] = await db.update(testimonials).set(input).where(eq(testimonials.id, before.id)).returning();
    if (before.avatarFileId && before.avatarFileId !== row.avatarFileId) await removeIfOrphan(db, storage, before.avatarFileId);
    await audit(db, req.user, "testimonial.update", "testimonial", row.id, { before, after: row });
    res.json({ testimonial: adminTestimonial(row) });
  });

  router.delete("/testimonials/:id", async (req, res) => {
    const row = await one(parse(idParam, req.params.id));
    await db.delete(testimonials).where(eq(testimonials.id, row.id));
    if (row.avatarFileId) await removeIfOrphan(db, storage, row.avatarFileId);
    await audit(db, req.user, "testimonial.delete", "testimonial", row.id, { before: row });
    res.status(204).end();
  });

  router.post("/testimonials/reorder", async (req, res) => {
    const { ids } = parse(z.object({ ids: z.array(z.number().int()).min(1).max(500) }), req.body);
    await db.transaction(async (tx) => {
      for (const [sort, id] of ids.entries()) await tx.update(testimonials).set({ sort }).where(eq(testimonials.id, id));
    });
    await audit(db, req.user, "testimonial.reorder", "testimonial", null, { after: ids });
    res.status(204).end();
  });

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024, files: 1 } });
  router.post("/images", (req, res, next) => {
    upload.single("file")(req, res, async (err) => {
      try {
        if (err) throw new HttpError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, err.code === "LIMIT_FILE_SIZE" ? `Photos can be up to ${MAX_IMAGE_MB} MB` : err.message);
        if (!req.file) throw badRequest("Choose a photo to upload");
        const kind = sniffImage(req.file.buffer);
        if (!kind) throw badRequest("Use a JPG, PNG or WebP photo");
        const key = await storage.put(req.file.buffer, kind.ext);
        const [row] = await db
          .insert(files)
          .values({ storageKey: key, originalName: path.basename(req.file.originalname).slice(0, 200), mime: kind.mime, size: req.file.size, uploadedBy: req.user.id, public: true })
          .returning();
        await audit(db, req.user, "file.upload", "file", row.id, { after: { name: row.originalName, size: row.size, mime: row.mime } });
        res.status(201).json({ file: { id: row.id, url: `/api/media/${row.id}`, size: row.size, mime: row.mime } });
      } catch (e) {
        next(e);
      }
    });
  });

  return router;
}
