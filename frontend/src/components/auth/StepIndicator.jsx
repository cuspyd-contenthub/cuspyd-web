import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Two-step progress: "Your details" → "Verify email". */
export function StepIndicator({ step }) {
  const steps = ["Your details", "Verify email"];
  return (
    <ol className="flex items-center gap-2" aria-label="Sign-up progress" data-testid="signup-steps">
      {steps.map((label, index) => {
        const done = index < step;
        const current = index === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={current ? "step" : undefined}>
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                done ? "bg-emerald-500 text-white" : current ? "bg-brand text-white" : "bg-slate-100 text-slate-400",
              )}
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span className={cn("text-xs font-semibold", current ? "text-ink" : "text-slate-400")}>{label}</span>
            {index < steps.length - 1 ? <span className={cn("h-0.5 flex-1 rounded-full", done ? "bg-emerald-500" : "bg-slate-200")} /> : null}
          </li>
        );
      })}
    </ol>
  );
}
