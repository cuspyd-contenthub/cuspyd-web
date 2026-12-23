import { ArrowDown } from "lucide-react";
import { BRAND } from "@/components/admin/charts/chartUtils";

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

/**
 * Conversion funnel for the period's sign-up cohort: one bar per step (width vs the first
 * step) and the step-to-step conversion between them. Props: steps [{ label, value }].
 */
export function Funnel({ steps }) {
  const first = steps[0]?.value ?? 0;
  if (!first) return <p className="py-8 text-center text-sm text-slate-500">Nobody signed up in this period, so there's no funnel yet.</p>;
  return (
    <ol className="flex flex-col" data-testid="funnel">
      {steps.map((s, i) => {
        const prev = steps[i - 1];
        return (
          <li key={s.label}>
            {prev ? (
              <p className="flex items-center gap-1.5 py-1.5 pl-1 text-xs text-slate-500 tabular-nums" data-testid="funnel-step-rate">
                <ArrowDown className="size-3.5 text-slate-400" aria-hidden />
                <span className="font-medium text-slate-700">{pct(s.value, prev.value)}%</span> of {prev.label.toLowerCase()}
              </p>
            ) : null}
            <div title={`${s.label}: ${s.value.toLocaleString("en-IN")} (${pct(s.value, first)}% of sign-ups)`}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-ink">{s.label}</span>
                <span className="text-xs text-slate-600 tabular-nums">
                  <span className="font-semibold text-ink">{s.value.toLocaleString("en-IN")}</span>
                  <span className="text-slate-400"> · {pct(s.value, first)}%</span>
                </span>
              </div>
              <div className="h-3 w-full rounded bg-slate-100">
                <div className="h-full rounded" style={{ width: `${Math.max(s.value ? 1.5 : 0, pct(s.value, first))}%`, background: BRAND }} />
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Students per track with the paid share drawn inside each bar.
 * Props: items [{ label, value, paid }].
 */
export function TrackShare({ items }) {
  if (!items?.length) return <p className="py-6 text-center text-sm text-slate-500">No students yet.</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div data-testid="track-share">
      <div className="mb-3 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: BRAND }} aria-hidden /> Paid now
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-blue-200" aria-hidden /> Free
        </span>
      </div>
      <ul className="flex flex-col gap-3">
        {items.map((t) => (
          <li key={t.label} title={`${t.label}: ${t.value.toLocaleString("en-IN")} students, ${t.paid.toLocaleString("en-IN")} paid (${pct(t.paid, t.value)}%)`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium text-ink">{t.label}</span>
              <span className="text-xs whitespace-nowrap text-slate-600 tabular-nums">
                <span className="font-semibold text-ink">{t.value.toLocaleString("en-IN")}</span>
                <span className="text-slate-400"> · {pct(t.paid, t.value)}% paid</span>
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-50">
              <div className="flex h-full gap-[2px] overflow-hidden rounded-full" style={{ width: `${Math.max(2, (t.value / max) * 100)}%` }}>
                {t.paid ? <div className="h-full" style={{ width: `${(t.paid / t.value) * 100}%`, background: BRAND }} /> : null}
                {t.value - t.paid ? <div className="h-full flex-1 bg-blue-200" /> : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
