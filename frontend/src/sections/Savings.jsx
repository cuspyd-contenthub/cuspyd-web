import { Check, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { useTrialDialog } from "@/components/TrialDialog";
import { useSiteSection } from "@/lib/site";

export const SAVINGS_DEFAULTS = {
  heading: {
    overline: "With Cuspyd / without Cuspyd",
    title: "One subscription",
    accent: "instead of four.",
    sub: "Drag the slider to your prep runway and watch the standalone costs stack up against a single Cuspyd plan.",
  },
  proAnnualPrice: 6999,
  planName: "All-Access Pro",
  costs: [
    { label: "Standalone video app", perYear: 12000 },
    { label: "Question bank subscription", perYear: 8000 },
    { label: "Printed notes & flashcards", perYear: 5500 },
    { label: "Test series", perYear: 6000 },
  ],
  footnote:
    "Illustrative comparison using typical standalone prices in India, against the All-Access Pro annual plan. Final prices to be confirmed.",
};

const COUNT_WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

const formatINR = (amount) => `₹${amount.toLocaleString("en-IN")}`;

export function Savings() {
  const { openTrial } = useTrialDialog();
  const [years, setYears] = useState(4);
  const c = useSiteSection("savings", SAVINGS_DEFAULTS);
  const proAnnualPrice = Number(c.proAnnualPrice) || 0;
  const standalonePerYear = c.costs.reduce(
    (sum, item) => sum + (Number(item.perYear) || 0),
    0,
  );

  const withoutTotal = standalonePerYear * years;
  const withTotal = proAnnualPrice * years;
  const saved = withoutTotal - withTotal;
  const savedPercent = withoutTotal
    ? Math.round((saved / withoutTotal) * 100)
    : 0;
  // Width of the "with" bar, relative to the full "without" bar (capped at 100%).
  const withBarPercent = withoutTotal
    ? Math.min(100, Math.round((withTotal / withoutTotal) * 100))
    : 100;
  const purchaseCount = COUNT_WORDS[c.costs.length] ?? c.costs.length;
  // Slider track fill: maps 1..5 years onto 0..100%.
  const sliderFill = ((years - 1) / 4) * 100;
  return (
    <section
      id="savings"
      className="scroll-mt-20 bg-white px-3 py-10 sm:px-6 sm:py-16"
      data-testid="savings-section"
    >
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand via-[#1A70C2] to-navy px-5 py-16 shadow-[0_50px_100px_-40px_rgba(25,124,214,0.7)] sm:px-10 lg:px-16 lg:py-20">
        <div aria-hidden="true" className="bg-dots-light absolute inset-0" />
        <div
          aria-hidden="true"
          className="absolute -right-32 -top-32 size-96 rounded-full bg-glow/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-40 left-1/4 size-96 rounded-full bg-glow/20 blur-3xl"
        />
        <div className="relative">
          <SectionHeading
            dark
            overline={c.heading.overline}
            title={c.heading.title}
            accent={c.heading.accent}
            sub={c.heading.sub}
          />
          <Reveal delay={0.1}>
            <div className="mx-auto mt-12 max-w-2xl rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <label
                htmlFor="savings-years-slider"
                className="flex items-baseline justify-between gap-4"
              >
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-blue-100">
                  Your prep runway
                </span>
                <span
                  className="font-heading text-3xl font-extrabold text-white"
                  data-testid="savings-years-value"
                >
                  {years} {years === 1 ? "year" : "years"}
                </span>
              </label>
              <input
                id="savings-years-slider"
                type="range"
                min={1}
                max={5}
                step={1}
                value={years}
                onChange={(event) => setYears(Number(event.target.value))}
                data-testid="savings-years-slider"
                className="savings-range mt-5 w-full"
                style={{
                  "--fill": `${sliderFill}%`,
                }}
              />
              <div className="mt-3 flex justify-between text-[11px] font-bold text-blue-200">
                {[1, 2, 3, 4, 5].map((tick) => (
                  <button
                    type="button"
                    onClick={() => setYears(tick)}
                    data-testid={`savings-year-tick-${tick}`}
                    className={`rounded-full px-2 py-0.5 transition-colors ${tick === years ? "bg-white text-brand" : "hover:text-white"}`}
                    key={tick}
                  >
                    {tick}
                    {" yr"}
                  </button>
                ))}
              </div>
            </div>
          </Reveal>
          <div className="mx-auto mt-8 grid max-w-5xl gap-5 lg:grid-cols-2 lg:gap-6">
            <Reveal delay={0.15}>
              <div
                className="h-full rounded-3xl border border-white/15 bg-white/[0.08] p-6 text-white backdrop-blur-md sm:p-8"
                data-testid="savings-without-card"
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-white/15">
                    <X className="size-4 text-blue-100" />
                  </span>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-100">
                    Without Cuspyd
                  </p>
                </div>
                <h3 className="mt-3 font-heading text-2xl font-extrabold">
                  {purchaseCount} separate{" "}
                  {c.costs.length === 1 ? "purchase" : "purchases"}
                </h3>
                <ul className="mt-6 flex flex-col gap-3.5">
                  {c.costs.map((item, index) => (
                    <li
                      className="flex items-baseline justify-between gap-3 text-sm"
                      key={index}
                    >
                      <span className="text-blue-100">{item.label}</span>
                      <span
                        className="shrink-0 font-mono text-blue-200"
                        data-testid={`savings-item-${item.perYear}`}
                      >
                        {formatINR(Number(item.perYear) || 0)}
                        {"/yr × "}
                        {years}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 border-t border-white/15 pt-5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">
                      Total
                    </p>
                    <p
                      className="font-heading text-3xl font-extrabold text-blue-200 line-through decoration-white/70 decoration-2"
                      data-testid="savings-without-total"
                    >
                      {formatINR(withoutTotal)}
                    </p>
                  </div>
                  <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-full rounded-full bg-white/40" />
                  </div>
                </div>
              </div>
            </Reveal>
            <Reveal delay={0.22}>
              <div
                className="relative h-full rounded-3xl border-2 border-pop bg-white p-6 text-ink shadow-2xl sm:p-8"
                data-testid="savings-with-card"
              >
                <span className="absolute -top-3.5 right-6 inline-flex items-center gap-1 rounded-full bg-pop px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-lg">
                  <Sparkles className="size-3" />
                  {" Everything included"}
                </span>
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-blue-50">
                    <Check className="size-4 text-brand" />
                  </span>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">
                    With Cuspyd
                  </p>
                </div>
                <h3 className="mt-3 font-heading text-2xl font-extrabold">
                  {`One ${c.planName} plan`}
                </h3>
                <ul className="mt-6 flex flex-wrap gap-2">
                  {[
                    "3D lectures",
                    "Notes",
                    "MCQs",
                    "Flashcards",
                    "Tests",
                    "Leaderboard",
                  ].map((feature) => (
                    <li
                      className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-brand"
                      key={feature}
                    >
                      {feature}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 flex items-baseline justify-between text-sm text-slate-500">
                  <span>{`${c.planName}, billed yearly`}</span>
                  <span
                    className="shrink-0 font-mono"
                    data-testid="savings-with-rate"
                  >
                    {formatINR(proAnnualPrice)}
                    {"/yr × "}
                    {years}
                  </span>
                </p>
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                      Total
                    </p>
                    <p
                      className="font-heading text-3xl font-extrabold text-brand"
                      data-testid="savings-with-total"
                    >
                      {formatINR(withTotal)}
                    </p>
                  </div>
                  <div className="mt-3 h-3 overflow-hidden rounded-full bg-blue-50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand to-glow transition-[width] duration-500"
                      style={{
                        width: `${withBarPercent}%`,
                      }}
                      data-testid="savings-bar-with"
                    />
                  </div>
                </div>
                <div
                  className="mt-6 rounded-2xl bg-coral-soft p-4"
                  data-testid="savings-save-badge"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-pop">
                    You save
                  </p>
                  <p className="mt-1 font-heading text-4xl font-extrabold tracking-tight text-ink">
                    {formatINR(saved)}{" "}
                    <span className="text-pop">
                      {"· "}
                      {savedPercent}%
                    </span>
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.28}>
            <div className="mt-10 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => openTrial()}
                data-testid="savings-cta-button"
                className="rounded-full bg-white px-8 py-4 text-base font-bold text-brand shadow-xl transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-2xl active:scale-[0.98]"
              >
                Start saving with a free trial
              </button>
              <p className="max-w-md text-center text-xs text-blue-200">
                {c.footnote}
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
