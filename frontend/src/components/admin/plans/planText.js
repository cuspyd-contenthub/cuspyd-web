export const LESSON_TYPES = ["video", "notes", "mcq_set", "flashcards", "test"];

/** "Own BDS year", "All BDS years + MDS", … */
export function coverageSummary(plan) {
  const bds = plan.bdsCoverage === "all" ? "All BDS years" : plan.bdsCoverage === "own_year" ? "Student's own BDS year" : null;
  return [bds, plan.coversMds ? "NEET MDS" : null].filter(Boolean).join(" + ") || "Nothing";
}
