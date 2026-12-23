import { useState } from "react";
import { Card } from "@/components/admin/Card";
import { EmptyState } from "@/components/admin/EmptyState";
import { TimeSeriesChart } from "@/components/admin/charts/TimeSeriesChart";
import { compact, longDay } from "@/components/admin/charts/chartUtils";
import { formatINR } from "@/lib/format";
import { LineChart } from "lucide-react";
import { Segmented } from "./Segmented";

const inrCompact = (paise) => `₹${compact(paise / 100)}`;
const plural = (n, word) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;

/** Metric definitions. `weekly` formats a weekly bucket (used for the 12-month range). */
const METRICS = {
  signups: {
    label: "Sign-ups",
    kind: "bar",
    agg: "sum",
    total: (v) => plural(v, "sign-up"),
    value: (v, weekly) => `${plural(v, "sign-up")}${weekly ? " that week" : ""}`,
    tick: compact,
  },
  revenue: {
    label: "Revenue",
    kind: "bar",
    agg: "sum",
    total: formatINR,
    value: (v, weekly) => `${formatINR(v)}${weekly ? " that week" : ""}`,
    tick: inrCompact,
  },
  active: {
    label: "Active learners",
    kind: "area",
    agg: "avg",
    total: (v) => `${v.toLocaleString("en-IN")} a day on average`,
    value: (v, weekly) => (weekly ? `${v} a day on average that week` : plural(v, "active learner")),
    tick: compact,
  },
};

/** Weekly buckets (first day of each week as the label) for long ranges. */
function bucket(series, key, agg, size) {
  const out = [];
  for (let i = 0; i < series.length; i += size) {
    const chunk = series.slice(i, i + size);
    const sum = chunk.reduce((s, r) => s + (r[key] ?? 0), 0);
    out.push({ day: chunk[0].day, value: agg === "avg" ? Math.round((sum / chunk.length) * 10) / 10 : sum });
  }
  return out;
}

/**
 * Daily trend with a metric switch and a table view.
 * Props: series [{ day, signups, revenue, active }], rangeLabel, showRevenue.
 */
export function TrendCard({ series, rangeLabel, showRevenue = true }) {
  const [metric, setMetric] = useState("signups");
  const [asTable, setAsTable] = useState(false);
  const m = METRICS[metric];
  const weekly = series.length > 120;
  const data = weekly ? bucket(series, metric, m.agg, 7) : series.map((r) => ({ day: r.day, value: r[metric] ?? 0 }));
  const raw = series.map((r) => r[metric] ?? 0);
  const total = m.agg === "avg" ? Math.round((raw.reduce((a, b) => a + b, 0) / Math.max(raw.length, 1)) * 10) / 10 : raw.reduce((a, b) => a + b, 0);
  const empty = raw.every((v) => !v);
  const options = Object.entries(METRICS)
    .filter(([k]) => showRevenue || k !== "revenue")
    .map(([value, d]) => ({ value, label: d.label }));

  return (
    <Card
      title="Trend"
      description={`${weekly ? "Weekly" : "Daily"} ${m.label.toLowerCase()}, ${rangeLabel}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Metric" size="sm" value={metric} onChange={setMetric} options={options} testId="trend-metric" />
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            className="h-7 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-ink"
            aria-pressed={asTable}
            data-testid="trend-table-toggle"
          >
            {asTable ? "Chart" : "Table"}
          </button>
        </div>
      }
      data-testid="trend-card"
    >
      <p className="mb-3 font-heading text-xl font-semibold tracking-tight text-ink tabular-nums" data-testid="trend-total">
        {m.total(total)}
      </p>
      {empty ? (
        <EmptyState icon={LineChart} title={`No ${m.label.toLowerCase()} in this period`} description="Try a longer range or another track." className="py-10" />
      ) : asTable ? (
        <div className="max-h-[240px] overflow-y-auto" data-testid="trend-table">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1.5 font-medium">{weekly ? "Week of" : "Day"}</th>
                <th className="py-1.5 text-right font-medium">{m.label}</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.day} className="border-t border-slate-100">
                  <td className="py-1.5 text-slate-600">{longDay(d.day)}</td>
                  <td className="py-1.5 text-right text-ink tabular-nums">{metric === "revenue" ? formatINR(d.value) : d.value.toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <TimeSeriesChart
          key={metric}
          data={data}
          kind={m.kind}
          height={240}
          formatValue={(v) => m.value(v, weekly)}
          formatTick={m.tick}
          label={`${m.label}, ${rangeLabel}`}
          testId="trend-chart"
        />
      )}
    </Card>
  );
}
