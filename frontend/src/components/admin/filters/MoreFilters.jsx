import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { btn } from "../buttons";
import { FilterPopover } from "./Popover";

/**
 * "Filters" button opening a panel with the less-used filters (applied as you pick).
 * count: how many of the panel's filters are set (shown as a badge). onClear: resets them.
 */
export function MoreFilters({ count = 0, onClear, children, testId = "more-filters", label = "Filters" }) {
  const [open, setOpen] = useState(false);
  return (
    <FilterPopover
      open={open}
      onOpenChange={setOpen}
      align="end"
      triggerClassName={cn(btn.secondary, "text-[13px] data-popup-open:border-brand/50", count && "border-brand/30 text-ink")}
      triggerProps={{ "data-testid": testId, "aria-label": count ? `${label} (${count} set)` : label }}
      trigger={
        <>
          <SlidersHorizontal /> {label}
          {count ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white tabular-nums">{count}</span> : null}
        </>
      }
      className="w-[min(23rem,calc(100vw-1.5rem))]"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <p className="text-sm font-semibold text-ink">More filters</p>
        {count ? (
          <button type="button" className="text-[13px] font-medium text-slate-500 hover:text-ink" onClick={onClear} data-testid={`${testId}-clear`}>
            Reset
          </button>
        ) : null}
      </div>
      <div className="flex flex-col gap-4 px-4 py-4" data-testid={`${testId}-panel`}>
        {children}
      </div>
      <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
        <button type="button" className={btn.primary} onClick={() => setOpen(false)} data-testid={`${testId}-done`}>
          Done
        </button>
      </div>
    </FilterPopover>
  );
}

/** Labelled group inside the filters panel. */
export function FilterGroup({ label, hint, children }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-[13px] font-medium text-slate-700">{label}</legend>
      {children}
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </fieldset>
  );
}
