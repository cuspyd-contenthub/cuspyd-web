import { cn } from "@/lib/utils";

/** Cover gradients per course: BDS years step from sky to violet, MDS is deep brand. Same as the admin. */
const COVERS = {
  1: "from-sky-400 to-blue-600",
  2: "from-blue-500 to-indigo-600",
  3: "from-indigo-500 to-violet-600",
  4: "from-violet-500 to-fuchsia-600",
  mds: "from-navy via-[#1569B8] to-brand",
};
export const coverClass = (course) => COVERS[course.track === "mds" ? "mds" : course.bdsYear] ?? COVERS[1];
export const coverMark = (course) => (course.track === "mds" ? "MDS" : String(course.bdsYear ?? ""));

/** Gradient cover with a big watermark (year number / MDS). */
export function CourseCover({ course, className, children, ...props }) {
  return (
    <div className={cn("relative overflow-hidden bg-gradient-to-br text-white", coverClass(course), className)} {...props}>
      <span aria-hidden className="bg-dots-light absolute inset-0" />
      <span aria-hidden className="absolute -right-3 -bottom-8 font-heading text-[7rem] leading-none font-black text-white/15 select-none">
        {coverMark(course)}
      </span>
      <div className="relative">{children}</div>
    </div>
  );
}

/** Circular progress. value 0–100. */
export function ProgressRing({ value = 0, size = 56, stroke = 6, className, trackClass = "stroke-slate-200", barClass = "stroke-brand", children, label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(pct)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClass} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          className={cn("transition-[stroke-dashoffset] duration-700", barClass)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
