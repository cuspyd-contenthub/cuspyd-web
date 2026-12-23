import { ArrowDownUp, Check } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { FilterPopover } from "./Popover";

/** "Sort: Newest" button with a small list of sort orders. options: [{ value, label }]. */
export function SortControl({ options, value, onChange, testId = "sort" }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <FilterPopover
      open={open}
      onOpenChange={setOpen}
      align="end"
      triggerClassName="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-600 outline-none hover:bg-slate-100 hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/20 data-popup-open:bg-slate-100 [&_svg]:size-3.5"
      triggerProps={{ "data-testid": testId, "aria-label": `Sort: ${current.label}` }}
      trigger={
        <>
          <ArrowDownUp className="text-slate-400" />
          <span className="text-slate-500">Sort:</span>
          <span className="font-semibold text-ink">{current.label}</span>
        </>
      }
      className="w-52"
    >
      <div className="flex flex-col p-1.5" role="radiogroup" aria-label="Sort">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === current.value}
            onClick={() => {
              onChange(o.value);
              setOpen(false);
            }}
            className={cn("flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium hover:bg-slate-50", o.value === current.value ? "text-brand" : "text-ink")}
            data-testid={`${testId}-option-${o.value}`}
          >
            {o.label}
            {o.value === current.value ? <Check className="size-4" /> : null}
          </button>
        ))}
      </div>
    </FilterPopover>
  );
}
