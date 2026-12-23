import { ChevronsLeftRight, Clock, Zap } from "lucide-react";
import { useState } from "react";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { useSiteSection } from "@/lib/site";

export const TIME_SAVED_DEFAULTS = {
  heading: {
    overline: "Time saved",
    title: "Get your evenings",
    accent: "back.",
    sub: "Drag the handle to compare a typical study week without Cuspyd and with it.",
  },
  tasks: [
    {
      task: "Finding notes",
      without: 5,
      withC: 0.5,
      withoutNote: "WhatsApp groups, seniors, random PDFs",
      withNote: "Structured notes, ready for every subject",
    },
    {
      task: "Switching between apps",
      without: 3,
      withC: 0,
      withoutNote: "Video app, QBank, test series, notes",
      withNote: "One app for everything",
    },
    {
      task: "Making flashcards",
      without: 4,
      withC: 0.5,
      withoutNote: "Writing and re-writing by hand",
      withNote: "Ready-made cards, just revise",
    },
    {
      task: "Finding & checking practice tests",
      without: 3,
      withC: 0.5,
      withoutNote: "Hunting papers, grading yourself",
      withNote: "Instant tests with explanations",
    },
    {
      task: "Travelling to coaching",
      without: 6,
      withC: 0,
      withoutNote: "Commute after college hours",
      withNote: "Learn from anywhere, any time",
    },
  ],
  footnote:
    "Illustrative estimate for a typical BDS student's week. Your mileage may vary.",
};

const sumHours = (tasks, key) =>
  tasks.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);

// Rounds away floating-point noise (0.1 + 0.2) to one decimal place.
const round1 = (hours) => Math.round(hours * 10) / 10;

// Whole hours print as-is, fractional hours to one decimal place.
const formatHours = (hours) =>
  hours === 0 ? "0 h" : `${hours % 1 === 0 ? hours : hours.toFixed(1)} h`;

export function WeekPanel({ variant, tasks = TIME_SAVED_DEFAULTS.tasks }) {
  const isWith = variant === "with";
  const total = round1(sumHours(tasks, isWith ? "withC" : "without"));
  return (
    <div
      className={
        isWith
          ? "absolute inset-0 bg-gradient-to-br from-brand via-[#1A70C2] to-navy p-6 text-white sm:p-10"
          : "absolute inset-0 bg-[#F3F5FA] p-6 text-ink sm:p-10"
      }
    >
      <div
        className={
          isWith
            ? "flex h-full flex-col items-end text-right"
            : "flex h-full flex-col"
        }
      >
        <p
          className={
            isWith
              ? "inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white"
              : "inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-600"
          }
        >
          {isWith ? (
            <Zap className="size-3.5 text-glow" />
          ) : (
            <Clock className="size-3.5" />
          )}
          {isWith ? "With Cuspyd" : "Without Cuspyd"}
        </p>
        <p
          className="mt-4 font-heading text-5xl font-extrabold tracking-tight sm:text-6xl"
          data-testid={`timesave-${variant}-total`}
        >
          {formatHours(total)}
          <span
            className={
              isWith
                ? "text-lg font-bold text-blue-200"
                : "text-lg font-bold text-slate-400"
            }
          >
            {" / week"}
          </span>
        </p>
        <p
          className={
            isWith
              ? "mt-1 text-sm text-blue-100"
              : "mt-1 text-sm text-slate-500"
          }
        >
          {isWith
            ? "spent on admin around studying"
            : "lost to admin around studying"}
        </p>
        <ul
          className={`mt-6 flex w-full max-w-md flex-col gap-2.5 ${isWith ? "ml-auto" : ""}`}
        >
          {tasks.map((item, index) => {
            const hours = Number(isWith ? item.withC : item.without) || 0;
            return (
              <li
                className={
                  isWith
                    ? "rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur"
                    : "rounded-2xl border border-slate-200 bg-white px-4 py-3"
                }
                key={index}
              >
                <div
                  className={`flex items-baseline justify-between gap-3 ${isWith ? "flex-row-reverse" : ""}`}
                >
                  <span className="text-sm font-bold">{item.task}</span>
                  <span
                    className={`shrink-0 font-mono text-sm font-bold ${isWith ? "text-white" : "text-slate-500"}`}
                  >
                    {formatHours(hours)}
                  </span>
                </div>
                <p
                  className={`mt-0.5 text-xs ${isWith ? "text-blue-100" : "text-slate-500"}`}
                >
                  {isWith ? item.withNote : item.withoutNote}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function TimeSaved() {
  // Position of the divider, as % from the left (100 = only "without" visible).
  const [split, setSplit] = useState(50);
  const c = useSiteSection("timeSaved", TIME_SAVED_DEFAULTS);
  const hoursSaved = round1(
    sumHours(c.tasks, "without") - sumHours(c.tasks, "withC"),
  );
  return (
    <section
      id="time"
      className="scroll-mt-20 bg-white py-20 sm:py-24 lg:py-28"
      data-testid="timesave-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline={c.heading.overline}
          title={c.heading.title}
          accent={c.heading.accent}
          sub={c.heading.sub}
        />
        <Reveal delay={0.1}>
          <div
            className="relative mx-auto mt-12 h-[640px] max-w-5xl select-none overflow-hidden rounded-[2.5rem] border border-blue-100 shadow-[0_40px_90px_-35px_rgba(25,124,214,0.5)] sm:h-[600px]"
            data-testid="timesave-compare"
          >
            <WeekPanel variant="without" tasks={c.tasks} />
            <div
              className="absolute inset-0"
              style={{
                clipPath: `inset(0 0 0 ${split}%)`,
              }}
              data-testid="timesave-with-layer"
            >
              <WeekPanel variant="with" tasks={c.tasks} />
            </div>
            <div
              className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white shadow-[0_0_20px_rgba(0,0,0,0.25)]"
              style={{
                left: `${split}%`,
              }}
            >
              <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-pop bg-white text-pop shadow-xl">
                <ChevronsLeftRight className="size-6" />
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(event) => setSplit(Number(event.target.value))}
              aria-label="Compare a study week without and with Cuspyd"
              data-testid="timesave-compare-slider"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </Reveal>
        <div className="mx-auto mt-4 flex max-w-5xl flex-wrap justify-center gap-2">
          {[
            {
              label: "Without Cuspyd",
              value: 100,
              id: "without",
            },
            {
              label: "Side by side",
              value: 50,
              id: "split",
            },
            {
              label: "With Cuspyd",
              value: 0,
              id: "with",
            },
          ].map((preset) => (
            <button
              type="button"
              onClick={() => setSplit(preset.value)}
              data-testid={`timesave-show-${preset.id}`}
              aria-pressed={split === preset.value}
              className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${split === preset.value ? "bg-brand text-white" : "border border-slate-200 text-slate-600 hover:border-brand hover:text-brand"}`}
              key={preset.id}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <Reveal delay={0.15}>
          <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-3">
            {[
              {
                v: `${hoursSaved} h`,
                l: "saved every week",
                id: "week",
              },
              {
                v: `${Math.round(hoursSaved * 4.3)} h`,
                l: "saved every month",
                id: "month",
              },
              {
                v: `${Math.round((hoursSaved * 52) / 24)} days`,
                l: "of time back in a year",
                id: "year",
              },
            ].map((stat) => (
              <div
                className="rounded-3xl border border-blue-100 bg-sky p-6 text-center"
                data-testid={`timesave-stat-${stat.id}`}
                key={stat.id}
              >
                <p className="font-heading text-4xl font-extrabold tracking-tight text-brand">
                  {stat.v}
                </p>
                <p className="mt-1 text-sm text-slate-600">{stat.l}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs italic text-muted-foreground">
            {c.footnote}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
