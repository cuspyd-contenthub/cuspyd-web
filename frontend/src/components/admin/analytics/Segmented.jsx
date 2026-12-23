import { cn } from "@/lib/utils";

/**
 * Segmented control (radio group look). Props: label (accessible name), value, onChange,
 * options [{ value, label, short? }] (short is shown below sm), size ("md" | "sm"), testId.
 */
export function Segmented({ label, value, onChange, options, size = "md", className, testId }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100/70 p-0.5 [scrollbar-width:none]", className)}
      data-testid={testId}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value || "all"}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "shrink-0 rounded-md font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]",
              active ? "bg-white text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80" : "text-slate-500 hover:text-ink",
            )}
            data-testid={testId ? `${testId}-${o.value || "all"}` : undefined}
          >
            {o.short ? (
              <>
                <span className="sm:hidden">{o.short}</span>
                <span className="hidden sm:inline">{o.label}</span>
              </>
            ) : (
              o.label
            )}
          </button>
        );
      })}
    </div>
  );
}
