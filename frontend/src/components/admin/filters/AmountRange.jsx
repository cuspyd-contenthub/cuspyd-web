import { useEffect, useRef, useState } from "react";

const box =
  "flex h-9 min-w-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15";

/** Debounced number box with a ₹ prefix. Commits whole rupees ("" when empty). */
function RupeeInput({ value, onChange, label, testId }) {
  const [text, setText] = useState(value ?? "");
  // Call the latest onChange when the debounce fires, so filters changed meanwhile aren't overwritten.
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => setText(value ?? ""), [value]);
  useEffect(() => {
    if (text === (value ?? "")) return undefined;
    const t = setTimeout(() => latest.current(text === "" ? "" : String(Math.max(0, Math.floor(Number(text) || 0)))), 400);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className={box}>
        <span className="text-sm text-slate-400">₹</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Any"
          className="w-full min-w-0 bg-transparent text-sm text-ink tabular-nums outline-none placeholder:text-slate-400"
          data-testid={testId}
        />
      </span>
    </label>
  );
}

/** Min / max amount in rupees. onChange({ min, max }). */
export function AmountRangeFields({ min, max, onChange, testId = "amount" }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <RupeeInput label="Min" value={min} onChange={(v) => onChange({ min: v, max: max ?? "" })} testId={`${testId}-min`} />
      <RupeeInput label="Max" value={max} onChange={(v) => onChange({ min: min ?? "", max: v })} testId={`${testId}-max`} />
    </div>
  );
}

/** "₹500 – ₹5,000", "₹500+", "Up to ₹5,000". */
export function amountLabel(min, max) {
  const r = (v) => `₹${Number(v).toLocaleString("en-IN")}`;
  if (min && max) return `${r(min)} – ${r(max)}`;
  if (min) return `${r(min)}+`;
  if (max) return `Up to ${r(max)}`;
  return "";
}
