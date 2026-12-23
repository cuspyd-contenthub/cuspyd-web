import { useQueryClient } from "@tanstack/react-query";
import { BookOpenText, CircleAlert, Layers, ListChecks, LoaderCircle, PlayCircle, Timer } from "lucide-react";
import { useCallback } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Don't retry client errors (401/402/404/422); retry network/5xx once. */
export const retryServerErrors = (count, error) => !(error instanceof ApiError && error.status < 500) && count < 1;

/** Invalidate everything that changes when progress or entitlements change. */
export function useInvalidateLearning() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all(
        ["dashboard", "course", "courses", "lesson", "me-orders"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
    [queryClient],
  );
}

export const LESSON_ICONS = {
  video: PlayCircle,
  notes: BookOpenText,
  mcq_set: ListChecks,
  flashcards: Layers,
  test: Timer,
};

export function LessonTypeIcon({ type, className }) {
  const Icon = LESSON_ICONS[type] ?? BookOpenText;
  return <Icon className={className} aria-hidden="true" />;
}

export const CARD = "rounded-[1.75rem] bg-white shadow-[0_1px_2px_rgba(18,38,63,0.04)] ring-1 ring-slate-200/70";
export const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-[#156BBB] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";
export const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-slate-200 bg-white px-5 py-2 text-sm font-bold text-ink transition-colors hover:border-brand hover:text-brand active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

export function Card({ className, ...props }) {
  return <div className={cn(CARD, className)} {...props} />;
}

export function Overline({ className, children }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-brand", className)}>
      {children}
    </span>
  );
}

export function Chip({ tone = "blue", className, children, ...props }) {
  const tones = {
    blue: "bg-blue-50 text-brand",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-600",
    slate: "bg-slate-100 text-slate-600",
    dark: "bg-white/10 text-aqua",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold", tones[tone], className)} {...props}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, className, tone = "brand", label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full", tone === "light" ? "bg-white/20" : "bg-blue-50", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", tone === "light" ? "bg-glow" : "bg-gradient-to-r from-brand to-brand-bright")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn("animate-pulse rounded-2xl bg-blue-100/60", className)} aria-hidden="true" />;
}

export function Spinner({ className, label = "Loading" }) {
  return (
    <div className={cn("grid place-items-center py-16", className)} data-testid="student-loading">
      <LoaderCircle className="size-7 animate-spin text-brand" aria-label={label} />
    </div>
  );
}

export function ErrorState({ error, onRetry, title = "Something went wrong", className }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center", className)} data-testid="student-error">
      <CircleAlert className="size-8 text-rose-400" />
      <p className="font-heading text-lg font-bold text-ink">{title}</p>
      <p className="max-w-md text-sm text-slate-600">{errorMessage(error)}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={BTN_SECONDARY} data-testid="student-error-retry">
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon: Icon = BookOpenText, title, children, className }) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-3xl border border-dashed border-blue-200 bg-white/60 p-8 text-center", className)}>
      <Icon className="size-7 text-brand/60" />
      <p className="font-heading text-base font-bold text-ink">{title}</p>
      {children ? <div className="text-sm text-slate-600">{children}</div> : null}
    </div>
  );
}

/** The container every student page uses. */
export function Page({ className, children }) {
  return <div className={cn("mx-auto w-full max-w-[1180px] px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-10", className)}>{children}</div>;
}

/** Dark brand panel with dots and glow blobs, like the auth aside. */
export function BrandPanel({ className, children, ...props }) {
  return (
    <div className={cn("relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand via-[#1A70C2] to-navy text-white", className)} {...props}>
      <div aria-hidden="true" className="bg-dots-light absolute inset-0" />
      <div aria-hidden="true" className="absolute -right-24 -top-24 size-72 rounded-full bg-glow/30 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-32 left-1/4 size-72 rounded-full bg-glow/20 blur-3xl" />
      <div className="relative">{children}</div>
    </div>
  );
}
