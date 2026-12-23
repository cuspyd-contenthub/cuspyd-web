import { CircleAlert } from "lucide-react";
import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Labelled input used on every auth screen: 48px tall, leading icon, optional
 * prefix (e.g. "+91"), hint text, and an error message wired up for screen readers.
 */
export const AuthField = forwardRef(function AuthField(
  { label, optional, icon: Icon, prefix, hint, error, className, inputClassName, id, children, ...inputProps },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="text-sm font-semibold text-ink">
        {label}
        {optional ? <span className="ml-1.5 font-normal text-slate-400">(optional)</span> : null}
      </label>
      <div
        className={cn(
          "group flex h-12 items-center rounded-xl border bg-white transition-[border-color,box-shadow] focus-within:ring-4",
          error
            ? "border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/15"
            : "border-slate-200 hover:border-slate-300 focus-within:border-brand focus-within:ring-brand/15",
        )}
      >
        {Icon ? (
          <Icon
            aria-hidden="true"
            className={cn(
              "ml-3.5 size-[18px] shrink-0 transition-colors",
              error ? "text-rose-400" : "text-slate-400 group-focus-within:text-brand",
            )}
          />
        ) : null}
        {prefix ? (
          <span className="ml-3 shrink-0 border-r border-slate-200 pr-3 text-[15px] font-semibold text-slate-500">{prefix}</span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            "h-full w-full min-w-0 rounded-xl bg-transparent px-3 text-[15px] text-ink outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-60",
            inputClassName,
          )}
          {...inputProps}
        />
        {children}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-rose-600" data-testid={inputProps["data-testid"] ? `${inputProps["data-testid"]}-error` : undefined}>
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[13px] text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
