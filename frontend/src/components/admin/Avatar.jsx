import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-800",
  "bg-indigo-100 text-indigo-700",
  "bg-teal-100 text-teal-700",
];

export const initials = (name = "") =>
  name
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

/** Initials in a colour picked from the name, so the same person always gets the same colour. */
export function Avatar({ name, size = "md", className }) {
  const hash = [...(name ?? "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        size === "sm" ? "size-7 text-[11px]" : size === "lg" ? "size-12 text-base" : "size-9 text-xs",
        PALETTE[hash % PALETTE.length],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Avatar + name + secondary line, for table cells. */
export function PersonCell({ name, sub, className }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar name={name} />
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{name || "—"}</p>
        {sub ? <p className="truncate text-xs text-slate-500">{sub}</p> : null}
      </div>
    </div>
  );
}
