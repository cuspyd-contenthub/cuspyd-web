import { Check } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const savingPct = (plan) => Math.round((1 - plan.priceAnnual / (plan.priceMonthly * 12)) * 100);

/** Monthly / Annual switch with the "Save up to N%" badge. */
export function BillingToggle({ plans, billing, onChange }) {
  const maxSaving = Math.max(0, ...plans.map(savingPct));
  const option = (value, label) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={billing === value}
      data-testid={`pricing-toggle-${value}`}
      className={cn(
        "rounded-full px-5 py-2 text-sm font-bold transition-all",
        billing === value ? "bg-brand text-white shadow" : "text-slate-500 hover:text-ink",
      )}
    >
      {label}
      {value === "annual" && maxSaving > 0 ? (
        <span className="ml-2 rounded-full bg-pop px-2 py-0.5 text-[10px] font-extrabold text-white">
          {"Save up to "}
          {maxSaving}%
        </span>
      ) : null}
    </button>
  );
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1" role="group" aria-label="Billing period">
      {option("monthly", "Monthly")}
      {option("annual", "Annual")}
    </div>
  );
}

/**
 * The pricing cards from the landing page, shared with the in-app plans page.
 * `action(plan)` may return { label, disabled, note } to customise each card's button.
 */
export function PlanCards({ plans, billing, onChoose, action }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
      {plans.map((plan, index) => {
        const custom = action?.(plan) ?? {};
        return (
          <Reveal delay={0.12 + index * 0.06} className="h-full" key={plan.slug}>
            <article
              data-testid={`pricing-plan-card-${index}`}
              className={cn(
                "relative flex h-full flex-col rounded-3xl bg-white p-7 transition-all",
                plan.popular
                  ? "border-2 border-brand shadow-[0_40px_80px_-30px_rgba(25,124,214,0.55)] ring-8 ring-brand/5 lg:-translate-y-4"
                  : "border border-slate-200 hover:-translate-y-1.5 hover:shadow-xl",
              )}
            >
              {plan.popular ? (
                <span
                  className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-pop px-4 py-1.5 text-xs font-extrabold uppercase tracking-widest text-white shadow-lg shadow-blue-900/30"
                  data-testid={`pricing-popular-badge-${index}`}
                >
                  Most popular
                </span>
              ) : null}
              <h3 className="font-heading text-xl font-black tracking-tight text-ink">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{plan.blurb}</p>
              <p className="mt-6 font-heading text-5xl font-extrabold tracking-tight text-ink" data-testid={`pricing-price-${index}`}>
                {formatINR(billing === "monthly" ? plan.priceMonthly : plan.priceAnnual)}
                <span className="text-base font-semibold text-slate-400">/{billing === "monthly" ? "mo" : "yr"}</span>
              </p>
              {billing === "annual" ? (
                <p className="mt-1 font-mono text-xs text-brand" data-testid={`pricing-annual-note-${index}`}>
                  {"≈ "}
                  {formatINR(Math.round(plan.priceAnnual / 12))}/mo billed annually
                </p>
              ) : (
                <p className="mt-1 font-mono text-xs text-slate-400">
                  {"or "}
                  {formatINR(plan.priceAnnual)}/yr on annual billing
                </p>
              )}
              <ul className="mt-6 flex flex-1 flex-col gap-3">
                {plan.features.map((feature) => (
                  <li className="flex items-start gap-2.5 text-sm text-slate-600" key={feature}>
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blue-50 text-brand">
                      <Check className="size-3" />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
              {custom.note ? <p className="mt-5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-brand">{custom.note}</p> : null}
              <button
                type="button"
                disabled={custom.disabled}
                onClick={() => onChoose(plan)}
                data-testid={`pricing-choose-${index}`}
                className={cn(
                  "mt-7 rounded-2xl px-5 py-3.5 text-sm font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
                  plan.popular
                    ? "rounded-full bg-brand text-white shadow-lg shadow-blue-600/30 hover:bg-[#156BBB]"
                    : "rounded-full border-2 border-slate-200 text-ink hover:border-brand hover:text-brand",
                )}
              >
                {custom.label ?? "Choose plan"}
              </button>
            </article>
          </Reveal>
        );
      })}
    </div>
  );
}
