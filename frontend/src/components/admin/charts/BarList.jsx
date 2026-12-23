import { BRAND } from "./chartUtils";

/**
 * Horizontal bars for a breakdown, sorted by value, single brand hue, value at the tip.
 * Props: items [{ label, value }], formatValue?, empty (text when no items), testId.
 */
export function BarList({ items, formatValue = (v) => v.toLocaleString("en-IN"), empty = "No data yet.", testId }) {
  if (!items?.length) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const max = Math.max(...sorted.map((i) => i.value), 1);
  const total = sorted.reduce((s, i) => s + i.value, 0);
  return (
    <ul className="flex flex-col gap-3" data-testid={testId}>
      {sorted.map((item) => (
        <li key={item.label} title={`${item.label}: ${formatValue(item.value)} (${Math.round((item.value / total) * 100)}%)`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold text-ink">{item.label}</span>
            <span className="tabular-nums text-xs text-slate-600">
              {formatValue(item.value)} <span className="text-slate-400">· {Math.round((item.value / total) * 100)}%</span>
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-50">
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, (item.value / max) * 100)}%`, background: BRAND }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
