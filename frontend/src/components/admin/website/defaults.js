/**
 * Where each section's built-in content lives on the website. The editor opens
 * with these defaults (plus anything saved), so admins edit what visitors see.
 * Each landing module exports exactly one `*_DEFAULTS` object.
 */
const MODULES = {
  hero: () => import("@/sections/Hero"),
  bdsYears: () => import("@/sections/BdsYears"),
  neetMds: () => import("@/sections/NeetMds"),
  savings: () => import("@/sections/Savings"),
  timeSaved: () => import("@/sections/TimeSaved"),
  blog: () => import("@/sections/Blog"),
  appDownload: () => import("@/sections/AppDownload"),
  handsOn: () => import("@/sections/HandsOn"),
  footer: () => import("@/components/SiteFooter"),
};

/** Where to look at the section on the live site. */
export const SECTION_ANCHORS = {
  hero: "/#top",
  bdsYears: "/#years",
  neetMds: "/#neet-mds",
  savings: "/#savings",
  timeSaved: "/#time",
  blog: "/#blog",
  appDownload: "/#app",
  handsOn: "/#clinical",
  footer: "/#footer",
};

export async function loadDefaults(key) {
  const mod = await MODULES[key]?.();
  if (!mod) return {};
  const name = Object.keys(mod).find((k) => k.endsWith("_DEFAULTS"));
  return name ? structuredClone(mod[name]) : {};
}
