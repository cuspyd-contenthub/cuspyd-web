import { cn } from "@/lib/utils";

const TONES = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  red: "bg-rose-50 text-rose-700 ring-rose-600/15",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  blue: "bg-blue-50 text-brand ring-brand/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
  gray: "bg-slate-50 text-slate-600 ring-slate-500/15",
};
// Aliases used by the content manager.
const ALIASES = { slate: "gray", brand: "blue", rose: "red" };
const DOTS = { green: "bg-emerald-500", red: "bg-rose-500", amber: "bg-amber-500", blue: "bg-brand", violet: "bg-violet-500", gray: "bg-slate-400" };

const STATUS_TONES = {
  active: "green",
  paid: "green",
  current: "green",
  live: "green",
  suspended: "red",
  failed: "red",
  revoked: "red",
  refunded: "amber",
  draft: "amber",
  expired: "gray",
  created: "gray",
  scheduled: "blue",
  inactive: "gray",
};

const STATUS_LABELS = { created: "Pending" };

/** Small badge. Use <StatusBadge status="paid"/> for known statuses, or <Chip tone="blue">text</Chip>. */
export function Chip({ tone = "gray", dot = false, className, children, ...props }) {
  const t = ALIASES[tone] ?? tone;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        TONES[t] ?? TONES.gray,
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden className={cn("size-1.5 rounded-full", DOTS[t] ?? DOTS.gray)} /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status, label, className }) {
  const tone = STATUS_TONES[status] ?? "gray";
  const text = label ?? STATUS_LABELS[status] ?? (status ? status[0].toUpperCase() + status.slice(1) : "—");
  return (
    <Chip tone={tone} dot className={className} data-testid={`status-${status}`}>
      {text}
    </Chip>
  );
}
