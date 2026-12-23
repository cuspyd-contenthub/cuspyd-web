import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { FacetTriggerContent, facetTriggerClass } from "./FacetFilter";
import { FilterPopover } from "./Popover";
import { DATE_PRESETS, isoDay, presetFor, rangeLabel } from "./values";

const dateInput =
  "h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none hover:border-slate-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15";

/**
 * Presets (Today, Last 7 days, Last 30 days, This month, Custom) + from/to day inputs.
 * value: { from, to } as "YYYY-MM-DD"; onChange({ from, to }).
 */
export function DateRangeFields({ from, to, onChange, testId = "date-range" }) {
  const preset = presetFor(from, to);
  const [custom, setCustom] = useState(Boolean((from || to) && !preset));
  const showInputs = custom || Boolean((from || to) && !preset);
  const today = isoDay(new Date());
  const chip = (on) =>
    cn(
      "inline-flex h-8 items-center rounded-lg border px-2.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/20",
      on ? "border-brand/40 bg-blue-50 text-brand" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-ink",
    );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Date range">
        {DATE_PRESETS.map((p) => {
          const on = preset?.value === p.value && !custom;
          return (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={on}
              className={chip(on)}
              onClick={() => {
                setCustom(false);
                onChange(on ? { from: "", to: "" } : p.range());
              }}
              data-testid={`${testId}-preset-${p.value}`}
            >
              {p.label}
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={showInputs} className={chip(showInputs)} onClick={() => setCustom(true)} data-testid={`${testId}-preset-custom`}>
          Custom
        </button>
      </div>
      {showInputs ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">From</span>
            <input type="date" className={dateInput} value={from ?? ""} max={to || today} onChange={(e) => onChange({ from: e.target.value, to: to ?? "" })} data-testid={`${testId}-from`} />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">To</span>
            <input type="date" className={dateInput} value={to ?? ""} min={from || undefined} max={today} onChange={(e) => onChange({ from: from ?? "", to: e.target.value })} data-testid={`${testId}-to`} />
          </label>
        </div>
      ) : null}
    </div>
  );
}

/** Inline date-range filter: a trigger like the other filters, with the presets in a popover. */
export function DateRangeFilter({ label = "Date", from, to, onChange, testId = "filter-date" }) {
  const summary = rangeLabel(from, to);
  return (
    <FilterPopover
      triggerClassName={facetTriggerClass(Boolean(summary))}
      triggerProps={{ "data-testid": testId, "aria-label": summary ? `${label}: ${summary}` : `Filter by ${label.toLowerCase()}` }}
      trigger={<FacetTriggerContent icon={CalendarDays} label={label} summary={summary} />}
      className="w-[min(21rem,calc(100vw-1.5rem))] p-3"
    >
      <div className="mb-2.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
      <DateRangeFields from={from} to={to} onChange={onChange} testId={testId} />
      {summary ? (
        <button
          type="button"
          onClick={() => onChange({ from: "", to: "" })}
          className="mt-3 w-full rounded-lg border-t border-slate-100 pt-2 text-center text-[13px] font-medium text-slate-600 hover:text-ink"
          data-testid={`${testId}-clear`}
        >
          Clear dates
        </button>
      ) : null}
    </FilterPopover>
  );
}
