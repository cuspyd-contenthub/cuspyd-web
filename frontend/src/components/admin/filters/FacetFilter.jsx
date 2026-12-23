import { Check, ChevronDown, PlusCircle } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { FilterPopover } from "./Popover";
import { listSummary } from "./values";

/** Trigger style shared by the inline filters: dashed "+ Label" when empty, filled "Label | value" when set. */
export function facetTriggerClass(active) {
  return cn(
    "inline-flex h-9 max-w-full shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/20 data-popup-open:border-brand/50 [&_svg]:size-3.5 [&_svg]:shrink-0",
    active
      ? "border-brand/30 bg-blue-50/60 text-ink hover:border-brand/50"
      : "border-dashed border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-ink",
  );
}

export function FacetTriggerContent({ icon: Icon = PlusCircle, label, summary }) {
  return summary ? (
    <>
      <span className="text-slate-500">{label}</span>
      <span aria-hidden className="h-4 w-px bg-brand/20" />
      <span className="min-w-0 truncate font-semibold text-brand">{summary}</span>
      <ChevronDown className="text-slate-400" />
    </>
  ) : (
    <>
      <Icon className="text-slate-400" />
      {label}
    </>
  );
}

/**
 * Inline filter with a popover list of options.
 * multiple: value is an array (checkboxes); otherwise value is a string (radio, closes on pick).
 * options: [{ value, label, short?, hint? }]
 */
export function FacetFilter({ label, options, value, onChange, multiple = false, icon, testId, emptyLabel }) {
  const [open, setOpen] = useState(false);
  const selected = multiple ? (value ?? []) : value ? [value] : [];
  const summary = selected.length ? listSummary(options, selected) : "";

  const toggle = (v) => {
    if (!multiple) {
      onChange(v === value ? "" : v);
      setOpen(false);
      return;
    }
    // Keep the options' order in the URL so the same filter always has the same URL.
    const next = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v];
    onChange(options.map((o) => o.value).filter((o) => next.includes(o)));
  };

  return (
    <FilterPopover
      open={open}
      onOpenChange={setOpen}
      triggerClassName={facetTriggerClass(selected.length > 0)}
      triggerProps={{ "data-testid": testId, "aria-label": summary ? `${label}: ${summary}` : `Filter by ${label.toLowerCase()}` }}
      trigger={<FacetTriggerContent icon={icon} label={label} summary={summary} />}
    >
      <div className="px-3 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
      <div className="flex flex-col p-1.5 pt-0" role={multiple ? "group" : "radiogroup"} aria-label={label} data-testid={testId ? `${testId}-options` : undefined}>
        {options.length === 0 ? <p className="px-2 py-2 text-xs text-slate-500">{emptyLabel ?? "Nothing to pick from."}</p> : null}
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              role={multiple ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => toggle(o.value)}
              className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
              data-testid={testId ? `${testId}-option-${o.value}` : undefined}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-4 shrink-0 place-items-center border transition-colors",
                  multiple ? "rounded-[5px]" : "rounded-full",
                  on ? "border-brand bg-brand text-white" : "border-slate-300 bg-white",
                )}
              >
                {on ? multiple ? <Check className="size-3" strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-white" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{o.label}</span>
                {o.hint ? <span className="block truncate text-xs text-slate-500">{o.hint}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      {selected.length ? (
        <div className="border-t border-slate-100 p-1.5">
          <button
            type="button"
            onClick={() => {
              onChange(multiple ? [] : "");
              setOpen(false);
            }}
            className="w-full rounded-lg px-2 py-1.5 text-center text-[13px] font-medium text-slate-600 hover:bg-slate-50 hover:text-ink"
            data-testid={testId ? `${testId}-clear` : undefined}
          >
            Clear selection
          </button>
        </div>
      ) : null}
    </FilterPopover>
  );
}
