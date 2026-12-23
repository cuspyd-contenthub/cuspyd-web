import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { surface } from "./styles";

/**
 * KPI tile. Props: label, value (preformatted), hint?, icon?, loading?,
 * trend? ({ pct: number, label: "vs previous 7 days" }), spark? (number[] for a mini chart).
 */
export function StatCard({ label, value, hint, icon: Icon, loading, trend, spark, className, ...props }) {
  return (
    <div className={cn(surface, "flex flex-col gap-3 p-4", className)} {...props}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        {Icon ? <Icon className="size-4 text-slate-400" aria-hidden="true" /> : null}
      </div>
      {loading ? (
        <div className="h-7 w-24 animate-pulse rounded-md bg-slate-100" />
      ) : (
        <div className="flex items-end justify-between gap-3">
          <p className="font-heading text-[26px] leading-none font-semibold tracking-tight text-ink tabular-nums">{value}</p>
          {spark?.length > 1 ? (
            <span className="hidden sm:block">
              <Sparkline values={spark} />
            </span>
          ) : null}
        </div>
      )}
      {trend && Number.isFinite(trend.pct) ? (
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular-nums",
              trend.pct > 0 ? "bg-emerald-50 text-emerald-700" : trend.pct < 0 ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600",
            )}
          >
            {trend.pct > 0 ? <TrendingUp className="size-3" /> : trend.pct < 0 ? <TrendingDown className="size-3" /> : null}
            {trend.pct > 0 ? "+" : ""}
            {trend.pct}%
          </span>
          {trend.label}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

/** Tiny area chart for a KPI tile. */
function Sparkline({ values, width = 84, height = 28 }) {
  const max = Math.max(...values, 1);
  const step = width / (values.length - 1);
  const points = values.map((v, i) => [i * step, height - 2 - (v / max) * (height - 4)]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <path d={`${line} L${width},${height} L0,${height} Z`} className="fill-brand/10" />
      <path d={line} className="fill-none stroke-brand" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
