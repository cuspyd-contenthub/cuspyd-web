import { X } from "lucide-react";

/**
 * Chips for the filters in effect, under the filter bar.
 * chips: [{ key, label, value, onRemove }]; onClearAll resets every filter.
 */
export function ActiveFilters({ chips, onClearAll, testId = "active-filters" }) {
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/50 px-4 py-2" data-testid={testId}>
      {chips.map((c) => (
        <span key={c.key} className="inline-flex h-7 max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white pr-1 pl-2.5 text-xs shadow-[0_1px_1px_rgba(15,23,42,0.03)]" data-testid={`${testId}-chip-${c.key}`}>
          <span className="text-slate-500">{c.label}:</span>
          <span className="min-w-0 truncate font-semibold text-ink">{c.value}</span>
          <button
            type="button"
            onClick={c.onRemove}
            className="ml-0.5 grid size-5 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-ink"
            aria-label={`Remove ${c.label} filter`}
            data-testid={`${testId}-remove-${c.key}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button type="button" onClick={onClearAll} className="ml-1 h-7 rounded-full px-2 text-xs font-semibold text-brand hover:bg-blue-50" data-testid={`${testId}-clear-all`}>
        Clear all
      </button>
    </div>
  );
}
