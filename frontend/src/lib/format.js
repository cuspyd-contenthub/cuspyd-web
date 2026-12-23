export const formatINR = (paise) => `₹${Math.round((paise ?? 0) / 100).toLocaleString("en-IN")}`;

export const formatDate = (value, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  value ? new Date(value).toLocaleDateString("en-IN", opts) : "—";

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "—";

export const formatDuration = (seconds) => {
  if (!seconds && seconds !== 0) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s).padStart(2, "0")}`;
};

export const LESSON_TYPE_LABELS = {
  video: "Video lecture",
  notes: "Notes",
  mcq_set: "MCQ practice",
  flashcards: "Flashcards",
  test: "Test",
};

export const trackLabel = (user) =>
  user?.track === "mds" ? "NEET MDS / NExT" : user?.track === "bds" ? ["", "1st", "2nd", "3rd", "Final"][user.bdsYear] + " year BDS" : "—";

export const firstName = (name = "") => name.replace(/^(dr\.?|prof\.?)\s+/i, "").split(" ")[0];

/** Days until a date, floored at 0. */
export const daysLeft = (value) => Math.max(0, Math.ceil((new Date(value) - Date.now()) / 86_400_000));
