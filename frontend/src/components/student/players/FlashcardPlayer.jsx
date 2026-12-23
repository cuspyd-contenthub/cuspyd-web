import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const NAV_BTN =
  "rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95";

/** Real flashcard deck with the landing FlashcardDemo look. */
export function FlashcardPlayer({ cards, subject }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [seen, setSeen] = useState(() => new Set());
  const card = cards[index];

  const goTo = (step) => {
    setFlipped(false);
    setIndex((i) => (i + step + cards.length) % cards.length);
  };

  useEffect(() => {
    if (flipped) setSeen((s) => new Set(s).add(index));
  }, [flipped, index]);

  if (!cards.length) {
    return <p className="rounded-2xl bg-sky p-6 text-center text-sm text-slate-500">No cards in this deck yet.</p>;
  }

  const flip = () => setFlipped((f) => !f);

  return (
    <div data-testid="flashcard-player">
      <div className="perspective-1000">
        <div
          role="button"
          tabIndex={0}
          onClick={flip}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              flip();
            }
          }}
          data-testid="flashcard"
          aria-label={flipped ? `Answer: ${card.backTitle}. Press to flip back.` : `Question: ${card.front}. Press to reveal the answer.`}
          className={cn("preserve-3d transitioning relative h-96 w-full cursor-pointer select-none sm:h-80", flipped && "rotate-y-180")}
        >
          <div className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 bg-ink px-5 py-3">
              <p className="truncate tabular-nums text-[11px] font-semibold uppercase tracking-widest text-aqua">Flashcards · {subject}</p>
              <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-50">
                {index + 1}/{cards.length}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-4 p-6 text-center">
              <p className="font-heading text-xl font-bold leading-snug text-ink sm:text-2xl" data-testid="flashcard-front">
                {card.front}
              </p>
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">(tap to reveal the answer)</p>
            </div>
          </div>
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 shadow-sm">
            <div className="flex items-center gap-2 bg-emerald-600 px-5 py-3">
              <Check className="size-4 shrink-0 text-white" />
              <p className="truncate tabular-nums text-[11px] font-semibold uppercase tracking-widest text-white" data-testid="flashcard-back-title">
                Answer — {card.backTitle}
              </p>
            </div>
            <ul className="flex flex-1 flex-col justify-center gap-2 overflow-y-auto p-6">
              {card.backPoints.map((point) => (
                <li className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700" key={point}>
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
            <p className="pb-4 text-center text-xs font-semibold uppercase tracking-widest text-blue-800">(tap to flip back)</p>
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => goTo(-1)} data-testid="flashcard-prev-button" className={NAV_BTN}>
            ‹ Prev
          </button>
          <p className="tabular-nums text-sm font-semibold text-muted-foreground" data-testid="flashcard-counter">
            {index + 1}/{cards.length}
          </p>
          <button type="button" onClick={() => goTo(1)} data-testid="flashcard-next-button" className={NAV_BTN}>
            Next ›
          </button>
        </div>
        <p className="tabular-nums text-xs font-semibold text-slate-500" data-testid="flashcard-seen">
          {seen.size}/{cards.length} revealed
        </p>
      </div>
    </div>
  );
}
