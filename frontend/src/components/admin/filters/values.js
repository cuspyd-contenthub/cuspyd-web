/** Helpers for filter values kept in the URL (multi-selects are comma-separated). */

/** "2,4" → ["2", "4"]; "" / undefined → []. */
export const parseList = (value) => (value ? String(value).split(",").map((v) => v.trim()).filter(Boolean) : []);

/** ["2", "4"] → "2,4"; [] → "" (removes the param). */
export const joinList = (values) => (values?.length ? values.join(",") : "");

/** Labels for selected values: ["2","4"] → "2nd, Final" (or "3 selected" when long). */
export function listSummary(options, values, { max = 2 } = {}) {
  const labels = values.map((v) => options.find((o) => o.value === v)?.short ?? options.find((o) => o.value === v)?.label ?? v);
  return labels.length > max ? `${labels.length} selected` : labels.join(", ");
}

const pad = (n) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" in local time (what the API's date filters take). */
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DD" → local Date (midnight). */
export const parseDay = (s) => (s ? new Date(`${s}T00:00:00`) : null);

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

export const DATE_PRESETS = [
  { value: "today", label: "Today", range: () => ({ from: isoDay(new Date()), to: isoDay(new Date()) }) },
  { value: "7d", label: "Last 7 days", range: () => ({ from: isoDay(daysAgo(6)), to: isoDay(new Date()) }) },
  { value: "30d", label: "Last 30 days", range: () => ({ from: isoDay(daysAgo(29)), to: isoDay(new Date()) }) },
  {
    value: "month",
    label: "This month",
    range: () => {
      const now = new Date();
      return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDay(now) };
    },
  },
];

/** The preset a from/to pair matches, if any. */
export function presetFor(from, to) {
  if (!from && !to) return null;
  return DATE_PRESETS.find((p) => {
    const r = p.range();
    return r.from === from && r.to === to;
  });
}

const fmtDay = (s, withYear) =>
  parseDay(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });

/** "1 Dec – 22 Dec", "Since 1 Dec", "Until 22 Dec", or the preset name. */
export function rangeLabel(from, to) {
  if (!from && !to) return "";
  const preset = presetFor(from, to);
  if (preset) return preset.label;
  const year = new Date().getFullYear();
  const withYear = [from, to].some((d) => d && parseDay(d).getFullYear() !== year);
  if (from && to) return from === to ? fmtDay(from, withYear) : `${fmtDay(from, withYear)} – ${fmtDay(to, withYear)}`;
  return from ? `Since ${fmtDay(from, withYear)}` : `Until ${fmtDay(to, withYear)}`;
}
