import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { inputClass } from "../FormField";

const PRESETS = [7, 30, 90, 365];

/** Resolve the picker's value to a number of days (NaN when the custom box is empty). */
export const durationDays = (days, custom) => (days === "custom" ? Number(custom) : days);

/** Grant length: preset pills (7/30/90 days, 1 year) or a custom number of days. */
export function DurationPicker({ days, custom, onChange, testId = "grant-days" }) {
  const pill = (on) =>
    cn(
      "h-8 rounded-lg border px-3 text-[13px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/20",
      on ? "border-brand/40 bg-blue-50 text-brand" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-ink",
    );
  const n = durationDays(days, custom);
  const ends = Number.isInteger(n) && n > 0 ? new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;
  return (
    <>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Duration">
        {PRESETS.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => onChange({ days: d, custom })} className={pill(days === d)} data-testid={`${testId}-${d}`}>
            {d === 365 ? "1 year" : `${d} days`}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={days === "custom"} onClick={() => onChange({ days: "custom", custom })} className={pill(days === "custom")} data-testid={`${testId}-custom`}>
          Custom
        </button>
      </div>
      {days === "custom" ? (
        <div className="mt-2 flex items-center gap-2">
          <Input
            type="number"
            min={1}
            max={3650}
            className={cn(inputClass, "w-28")}
            value={custom}
            onChange={(e) => onChange({ days, custom: e.target.value })}
            aria-label="Days"
            data-testid={`${testId}-input`}
          />
          <span className="text-sm text-slate-500">days</span>
        </div>
      ) : null}
      {ends ? <p className="text-xs text-slate-500">Access ends on {ends}.</p> : null}
    </>
  );
}
