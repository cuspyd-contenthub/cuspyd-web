import { eq } from "drizzle-orm";
import { settings } from "../db/schema.js";

export const SETTING_DEFAULTS = {
  freeDailyMcqLimit: 20,
};

export async function getSettings(db) {
  const rows = await db.select().from(settings);
  return { ...SETTING_DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}

export async function putSetting(db, key, value) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getSetting(db, key) {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return row ? row.value : SETTING_DEFAULTS[key];
}
