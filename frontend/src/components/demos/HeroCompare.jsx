import { SiYoutube as YoutubeIcon } from "@icons-pack/react-simple-icons";
import {
  ChevronsLeftRight,
  Clock,
  FileText,
  MessageCircle,
  Search,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { PdfPage } from "@/components/PdfPage";

const MINUTES_WITHOUT = 90;

const MINUTES_WITH = 18;

const MINUTES_SAVED = MINUTES_WITHOUT - MINUTES_WITH;

const SCATTERED_SOURCES = [
  {
    icon: MessageCircle,
    label: "Dental Materials batch group",
    meta: "312 unread · 'anyone has zinc phosphate notes?'",
  },
  {
    icon: FileText,
    label: "seniors_notes_FINAL (3).pdf",
    meta: "Handwritten scan · pages missing",
  },
  {
    icon: YoutubeIcon,
    label: "Zinc phosphate cement explained",
    meta: "48 min video · 3 ads",
  },
  {
    icon: Search,
    label: "zinc phosphate setting reaction pdf",
    meta: "11 tabs open",
  },
];

// Before/after slider comparing scattered revision sources with a Cuspyd notes page.
export function HeroCompare() {
  const [position, setPosition] = useState(50);
  return (
    <div className="mx-auto w-full max-w-[520px]">
      <div className="relative">
        <div
          className="relative aspect-[4/5] select-none overflow-hidden rounded-[2.5rem] border border-blue-100 shadow-[0_40px_80px_-25px_rgba(25,124,214,0.45)]"
          data-testid="hero-compare"
        >
          <div className="absolute inset-0 bg-[#EEF1F5] p-5 sm:p-7">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-600">
              <Clock className="size-3.5" />
              {" Without Cuspyd"}
            </p>
            <p
              className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-slate-700"
              data-testid="hero-compare-without-time"
            >
              {MINUTES_WITHOUT} min
            </p>
            <p className="text-sm text-slate-500">to revise one topic</p>
            <ul className="mt-5 flex flex-col gap-2.5">
              {SCATTERED_SOURCES.map((source, index) => (
                <li
                  className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                  style={{
                    transform: `rotate(${[-1.5, 1, -0.5, 1.5][index]}deg)`,
                  }}
                  key={source.label}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                    <source.icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-700">
                      {source.label}
                    </span>
                    <span className="block truncate text-xs text-slate-400">
                      {source.meta}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div
            className="absolute inset-0 bg-gradient-to-br from-brand to-[#0D5FA8] p-5 sm:p-7"
            style={{
              clipPath: `inset(0 0 0 ${position}%)`,
            }}
            data-testid="hero-compare-with-layer"
          >
            <div className="flex flex-col items-end text-right">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white">
                <Zap className="size-3.5" />
                {" With Cuspyd"}
              </p>
              <p
                className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-white"
                data-testid="hero-compare-with-time"
              >
                {MINUTES_WITH} min
              </p>
              <p className="text-sm text-blue-100">
                one structured page, ready to revise
              </p>
            </div>
            <div className="mt-5 ml-auto w-[78%] overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/30">
              <PdfPage
                page={21}
                width={420}
                alt="Cuspyd notes: Zinc phosphate cement, handbook page 21"
              />
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white shadow-[0_0_18px_rgba(0,0,0,0.25)]"
            style={{
              left: `${position}%`,
            }}
          >
            <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-brand bg-white text-brand shadow-xl">
              <ChevronsLeftRight className="size-5" />
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={position}
            onChange={(event) => setPosition(Number(event.target.value))}
            aria-label="Drag to compare revising a topic without and with Cuspyd"
            data-testid="hero-compare-slider"
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          />
        </div>
        <div
          className="absolute -bottom-7 left-1/2 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-2xl border border-blue-100 bg-white px-5 py-3 shadow-2xl shadow-blue-900/15"
          data-testid="hero-compare-saved"
        >
          <span className="font-heading text-3xl font-extrabold tracking-tight text-brand">
            {MINUTES_SAVED} min
          </span>
          <span className="text-sm font-semibold leading-tight text-ink">
            saved per topic
            <br />
            <span className="font-normal text-slate-500">with Cuspyd</span>
          </span>
        </div>
      </div>
      <p className="mt-12 text-center text-xs text-slate-500">
        ‹ Drag to compare › · illustrative revision time for one topic
      </p>
    </div>
  );
}
