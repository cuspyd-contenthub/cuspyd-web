import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Six single-digit boxes. Supports typing, backspace, arrow keys and pasting a whole code. */
export function OtpInput({ value, onChange, onComplete, disabled, invalid, autoFocus = true }) {
  const refs = useRef([]);
  // `value` keeps a space for an empty box so later digits never shift position.
  const digits = Array.from({ length: 6 }, (_, i) => (value[i] && value[i] !== " " ? value[i] : ""));

  const emit = (next) => {
    const code = next.map((d) => d || " ").join("").trimEnd();
    onChange(code);
    if (/^\d{6}$/.test(code)) onComplete?.(code);
  };

  const setAt = (index, digit) => {
    const next = digits.slice();
    next[index] = digit;
    emit(next);
  };

  const fillFrom = (index, text) => {
    const clean = text.replace(/\D/g, "").slice(0, 6 - index);
    if (!clean) return;
    const next = digits.slice();
    for (let i = 0; i < clean.length; i++) next[index + i] = clean[i];
    refs.current[Math.min(index + clean.length, 5)]?.focus();
    emit(next);
  };

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code" data-testid="otp-input">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => (refs.current[index] = el)}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={6}
          aria-label={`Digit ${index + 1}`}
          data-testid={`otp-digit-${index}`}
          onChange={(event) => {
            const text = event.target.value;
            if (text.length > 1) return fillFrom(index, text);
            if (!/^\d?$/.test(text)) return;
            setAt(index, text);
            if (text) refs.current[index + 1]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !digit && index > 0) {
              setAt(index - 1, "");
              refs.current[index - 1]?.focus();
            }
            if (event.key === "ArrowLeft") refs.current[index - 1]?.focus();
            if (event.key === "ArrowRight") refs.current[index + 1]?.focus();
          }}
          onPaste={(event) => {
            event.preventDefault();
            fillFrom(index, event.clipboardData.getData("text"));
          }}
          className={cn(
            "h-14 w-full min-w-0 rounded-2xl border-2 bg-white text-center font-mono text-2xl font-bold text-ink outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/15 disabled:opacity-60",
            invalid ? "border-rose-400" : digit ? "border-blue-200" : "border-slate-200",
          )}
        />
      ))}
    </div>
  );
}
