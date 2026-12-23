import { CircleAlert, GraduationCap, Stethoscope, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

export const HANDS_ON = "hands_on";
const YEARS = [
  { value: 1, label: "1st" },
  { value: 2, label: "2nd" },
  { value: 3, label: "3rd" },
  { value: 4, label: "Final" },
];

const TRACKS = [
  { value: "bds", title: "BDS", sub: "Year-wise plans", icon: GraduationCap },
  { value: "mds", title: "NEET MDS / NExT", sub: "PG entrance prep", icon: Trophy },
  { value: HANDS_ON, title: "Hands-on", sub: "Clinical program", icon: Stethoscope },
];

/**
 * "I'm preparing for": large radio cards for the track, then a year selector for BDS.
 * value = { track: "bds" | "mds" | "hands_on", bdsYear: 1-4 | null }
 */
export function TrackPicker({ value, onChange, includeHandsOn = false, error }) {
  const tracks = includeHandsOn ? TRACKS : TRACKS.filter((t) => t.value !== HANDS_ON);
  const pick = (track) => onChange({ track, bdsYear: track === "bds" ? (value.bdsYear ?? null) : null });

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-ink">I'm preparing for</legend>
      <div className={cn("grid gap-2", tracks.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2")} role="radiogroup" aria-label="Track">
        {tracks.map((track) => {
          const selected = value.track === track.value;
          return (
            <button
              key={track.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => pick(track.value)}
              data-testid={`track-option-${track.value}`}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-2xl border-2 p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20",
                tracks.length === 3 ? "max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-0 sm:min-h-[84px]" : "min-h-[84px]",
                selected ? "border-brand bg-blue-50 shadow-sm" : "border-slate-200 bg-white hover:border-brand/50",
              )}
            >
              <track.icon className={cn("size-5", tracks.length === 3 && "max-sm:row-span-2", selected ? "text-brand" : "text-slate-400")} aria-hidden="true" />
              <span className={cn("text-sm font-bold leading-tight", selected ? "text-brand" : "text-ink")}>{track.title}</span>
              <span className="text-xs leading-tight text-slate-500">{track.sub}</span>
            </button>
          );
        })}
      </div>

      {value.track === "bds" ? (
        <div className="mt-2 animate-pop-in">
          <p className="mb-1.5 text-sm font-semibold text-ink" id="bds-year-label">
            Your BDS year
          </p>
          <div className="grid grid-cols-4 gap-1 rounded-full border border-slate-200 bg-slate-50 p-1" role="radiogroup" aria-labelledby="bds-year-label">
            {YEARS.map((year) => {
              const selected = value.bdsYear === year.value;
              return (
                <button
                  key={year.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange({ track: "bds", bdsYear: year.value })}
                  data-testid={`bds-year-${year.value}`}
                  className={cn(
                    "h-10 rounded-full text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20",
                    selected ? "bg-brand text-white shadow" : "text-slate-600 hover:bg-white hover:text-brand",
                  )}
                >
                  {year.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-rose-600" data-testid="track-error">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : value.track && value.track !== HANDS_ON ? (
        <p className="text-[13px] text-slate-500">This sets which courses you see. Only our support team can change it later.</p>
      ) : null}
    </fieldset>
  );
}

/** Map the landing page's interest labels ("2nd year BDS", …) onto picker values. */
export function trackFromInterest(interest) {
  if (!interest) return { track: null, bdsYear: null };
  if (interest === "Hands-on program") return { track: HANDS_ON, bdsYear: null };
  if (interest.startsWith("NEET")) return { track: "mds", bdsYear: null };
  const year = { "1st year BDS": 1, "2nd year BDS": 2, "3rd year BDS": 3, "Final year BDS": 4 }[interest];
  return { track: "bds", bdsYear: year ?? null };
}

export const interestLabel = ({ track, bdsYear }) =>
  track === "mds" ? "NEET MDS / NExT" : track === HANDS_ON ? "Hands-on program" : `${["", "1st", "2nd", "3rd", "Final"][bdsYear]} year BDS`;
