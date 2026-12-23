import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const LECTURE_SECONDS = 744;

const SAMPLE_LECTURES = [
  "Zinc phosphate, step by step",
  "Crown preparation & finish lines",
  "GIC: composition & handling",
];

const CHAPTERS = [
  {
    at: 0,
    label: "Intro",
  },
  {
    at: 95,
    label: "Mixing",
  },
  {
    at: 240,
    label: "Setting reaction",
  },
  {
    at: 420,
    label: "Clinical tips",
  },
];

const SPEEDS = [1, 1.5, 2];

// Formats a number of seconds as m:ss.
function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// Mock lecture player: play/pause, scrubber, playback speed and chapter jumps.
export function VideoPlayerDemo() {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [activeLecture, setActiveLecture] = useState(0);

  // Advance the clock once per second while playing, scaled by speed.
  useEffect(() => {
    if (!playing) return;
    const intervalId = window.setInterval(() => {
      setCurrentTime((time) => Math.min(time + speed, LECTURE_SECONDS));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [playing, speed]);

  useEffect(() => {
    if (currentTime >= LECTURE_SECONDS) {
      setPlaying(false);
    }
  }, [currentTime]);

  const selectLecture = (index) => {
    setActiveLecture(index);
    setCurrentTime(0);
    setPlaying(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-gradient-to-br from-navy via-[#1569B8] to-ink shadow-inner">
          <span className="absolute left-4 top-4 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-aqua backdrop-blur">
            Interactive video
          </span>
          {playing ? null : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              data-testid="video-player-play-button"
              aria-label={playing ? "Pause lecture" : "Play lecture"}
              className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
            >
              <Play className="size-7 fill-white" />
            </button>
          )}
          {playing ? (
            <div className="absolute inset-0 grid place-items-center">
              <span className="grid size-16 place-items-center rounded-full bg-white/10 text-white">
                <Pause className="size-7 fill-white" />
              </span>
            </div>
          ) : null}
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-ink/80 p-3 backdrop-blur">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPlaying((isPlaying) => !isPlaying)}
                data-testid="video-player-toggle-button"
                aria-label={playing ? "Pause" : "Play"}
                className="grid size-8 shrink-0 place-items-center rounded-full bg-pop text-white transition-transform active:scale-95"
              >
                {playing ? (
                  <Pause className="size-4 fill-white" />
                ) : (
                  <Play className="size-4 fill-white" />
                )}
              </button>
              <span
                className="font-mono text-[11px] text-slate-300"
                data-testid="video-player-time"
              >
                {formatTime(currentTime)}
                {" / "}
                {formatTime(LECTURE_SECONDS)}
              </span>
              <input
                type="range"
                min={0}
                max={LECTURE_SECONDS}
                value={currentTime}
                onChange={(event) => setCurrentTime(Number(event.target.value))}
                data-testid="video-player-scrubber"
                aria-label="Scrub lecture"
                className="savings-slider w-full"
              />
              <div className="flex shrink-0 items-center gap-1">
                {SPEEDS.map((option) => (
                  <button
                    type="button"
                    onClick={() => setSpeed(option)}
                    data-testid={`video-player-speed-${option}x`}
                    aria-pressed={speed === option}
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold transition-colors",
                      speed === option
                        ? "bg-glow text-ink"
                        : "bg-white/10 text-slate-300 hover:bg-white/20",
                    )}
                    key={option}
                  >
                    {option}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {CHAPTERS.map((chapter) => (
            <button
              type="button"
              onClick={() => setCurrentTime(chapter.at)}
              data-testid={`video-player-chapter-${chapter.label.toLowerCase().replace(/\s+/g, "-")}`}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-brand hover:text-brand"
              key={chapter.label}
            >
              {formatTime(chapter.at)}
              {" · "}
              {chapter.label}
            </button>
          ))}
        </div>
      </div>
      <div className="lg:col-span-2">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Sample lecture
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {SAMPLE_LECTURES.map((title, index) => (
            <li key={title}>
              <button
                type="button"
                onClick={() => selectLecture(index)}
                data-testid={`video-lecture-item-${index}`}
                aria-pressed={activeLecture === index}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm font-semibold transition-all",
                  activeLecture === index
                    ? "border-brand bg-blue-50 text-brand"
                    : "border-slate-200 text-slate-600 hover:border-brand/50 hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg font-mono text-xs",
                    activeLecture === index
                      ? "bg-brand text-blue-50"
                      : "bg-slate-100 text-slate-500",
                  )}
                >
                  {index + 1}
                </span>
                {title}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-xl bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          Full BDS, NExT and NEET MDS libraries live in the app — with 3D
          animated concepts from experienced faculty.
        </p>
      </div>
    </div>
  );
}
