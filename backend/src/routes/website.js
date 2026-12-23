import express from "express";
import { and, asc, eq } from "drizzle-orm";
import { files, siteContent, testimonials } from "../db/schema.js";
import { notFound, parse, uuidParam } from "../lib/http.js";

/** Public URL of a testimonial's photo: an uploaded image, or the stored external link. */
export const avatarOf = (t) => (t.avatarFileId ? `/api/media/${t.avatarFileId}` : (t.avatarUrl ?? null));

export const publicTestimonial = (t) => ({ id: t.id, quote: t.quote, name: t.name, detail: t.detail, tag: t.tag, avatar: avatarOf(t) });

/** Website content shown to visitors (no login). */
export function websiteRoutes({ db, storage }) {
  const router = express.Router();

  // Saved website sections; the site falls back to its built-in text for anything missing.
  router.get("/site", async (_req, res) => {
    const rows = await db.select({ key: siteContent.key, value: siteContent.value }).from(siteContent);
    res.set("Cache-Control", "no-cache"); // revalidate (ETag) so saved edits show at once
    res.json({ sections: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  });

  router.get("/testimonials", async (_req, res) => {
    const rows = await db.select().from(testimonials).where(eq(testimonials.published, true)).orderBy(asc(testimonials.sort), asc(testimonials.id));
    res.set("Cache-Control", "no-cache"); // revalidate (ETag) so saved edits show at once
    res.json({ testimonials: rows.map(publicTestimonial) });
  });

  // Website images only: files flagged public. Lesson PDFs are never served here.
  router.get("/media/:id", async (req, res) => {
    const id = parse(uuidParam, req.params.id);
    const [file] = await db.select().from(files).where(and(eq(files.id, id), eq(files.public, true)));
    if (!file || !file.mime.startsWith("image/")) throw notFound("Image not found");
    res.set({
      "Content-Type": file.mime,
      "Content-Length": file.size,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    });
    storage.stream(file.storageKey).on("error", () => res.destroy()).pipe(res);
  });

  return router;
}
