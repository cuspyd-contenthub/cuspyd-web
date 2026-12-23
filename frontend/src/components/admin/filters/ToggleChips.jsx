import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Row of toggle chips for picking from a short list inside the filters panel.
 * multiple: value is an array; otherwise a string (clicking the selected chip clears it).
 */
export function ToggleChips({ options, value, onChange, multiple = false, label, testId }) {
  const selected = multiple ? (value ?? []) : value ? [value] : [];
  const toggle = (v) => {
    if (!multiple) return onChange(v === value ? "" : v);
    const next = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v];
    return onChange(options.map((o) => o.value).filter((o) => next.includes(o)));
  };
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label} data-testid={testId}>
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/20",
              on ? "border-brand/40 bg-blue-50 text-brand" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-ink",
            )}
            data-testid={testId ? `${testId}-${o.value}` : undefined}
          >
            {on ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
