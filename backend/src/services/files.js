import { and, eq, lt, sql } from "drizzle-orm";
import { files, lessons, siteContent, testimonials } from "../db/schema.js";

const isReferenced = async (db, fileId) => {
  const [row] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(sql`${lessons.data}->>'fileId' = ${fileId}`)
    .limit(1);
  if (row) return true;
  const [photo] = await db.select({ id: testimonials.id }).from(testimonials).where(eq(testimonials.avatarFileId, fileId)).limit(1);
  if (photo) return true;
  const [section] = await db
    .select({ key: siteContent.key })
    .from(siteContent)
    .where(sql`${siteContent.value}::text LIKE ${`%/api/media/${fileId}%`}`)
    .limit(1);
  return Boolean(section);
};

/** Delete an uploaded file if no lesson uses it any more. */
export async function removeIfOrphan(db, storage, fileId) {
  if (!fileId || (await isReferenced(db, fileId))) return false;
  const [file] = await db.delete(files).where(eq(files.id, fileId)).returning();
  if (file) await storage.remove(file.storageKey);
  return Boolean(file);
}

/** Delete uploads older than `olderThanHours` that never ended up in a lesson. */
export async function pruneOrphans(db, storage, { olderThanHours = 24 } = {}) {
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  const candidates = await db.select({ id: files.id }).from(files).where(and(lt(files.createdAt, cutoff)));
  let removed = 0;
  for (const { id } of candidates) if (await removeIfOrphan(db, storage, id)) removed++;
  return removed;
}
