import { Check } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const FLASHCARDS = [
  {
    subject: "General Anatomy",
    question: "Which cells are responsible for bone resorption?",
    answerTitle: "Osteoclasts (OC)",
    points: [
      "Large, multinucleated cells (monocyte–macrophage lineage)",
      "Sit in resorption lacunae (Howship's lacunae)",
      "Ruffled border faces the bone surface",
      "Secrete acids (H+) and enzymes (cathepsin K, MMPs)",
      "Dissolve mineral and degrade the organic bone matrix",
    ],
  },
  {
    subject: "Dental Materials",
    question:
      "Which cement bonds chemically to tooth structure and releases fluoride?",
    answerTitle: "Glass ionomer cement (GIC)",
    points: [
      "Polyacrylate chains chelate to calcium in enamel and dentine",
      "Acid–base setting between polyacrylic acid and aluminosilicate glass",
      "Sustained fluoride release over the restoration's life",
      "Low film thickness — usable as a luting agent",
    ],
  },
  {
    subject: "Oral Pathology",
    question: "The most common malignancy of the oral cavity is:",
    answerTitle: "Oral squamous cell carcinoma (OSCC)",
    points: [
      "Arises from the stratified squamous epithelium",
      "Risk factors: tobacco, areca nut, alcohol, HPV",
      "Common sites: tongue, floor of mouth, buccal mucosa",
      "Biopsy is diagnostic — incisional from the margin of the lesion",
    ],
  },
];

// Flip-card revision deck: tap to reveal the answer, then move on.
export function FlashcardDemo() {
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = FLASHCARDS[cardIndex];

  // Move by `step` cards (wrapping around) and show the question side.
  const goTo = (step) => {
    setFlipped(false);
    setCardIndex(
      (index) => (index + step + FLASHCARDS.length) % FLASHCARDS.length,
    );
  };

  return (
    <div>
      <div className="perspective-1000">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setFlipped((isFlipped) => !isFlipped)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setFlipped((isFlipped) => !isFlipped);
            }
          }}
          data-testid="flashcard"
          aria-label={
            flipped
              ? "Flashcard answer — tap to flip back"
              : "Flashcard question — tap to reveal answer"
          }
          className={cn(
            "preserve-3d transitioning relative h-96 w-full cursor-pointer select-none sm:h-80",
            flipped && "rotate-y-180",
          )}
        >
          <div className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between bg-ink px-5 py-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-aqua">
                {"Flashcards · "}
                {card.subject}
              </p>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-50">
                {cardIndex + 1}/{FLASHCARDS.length}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-4 p-6 text-center">
              <p className="font-heading text-xl font-bold leading-snug text-ink sm:text-2xl">
                {card.question}
              </p>
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                (tap to reveal the answer)
              </p>
            </div>
          </div>
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 shadow-sm">
            <div className="flex items-center gap-2 bg-emerald-600 px-5 py-3">
              <Check className="size-4 text-white" />
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-white">
                {"Answer — "}
                {card.answerTitle}
              </p>
            </div>
            <ul className="flex flex-1 flex-col justify-center gap-2 overflow-y-auto p-6">
              {card.points.map((point) => (
                <li
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700"
                  key={point}
                >
                  <span
                    className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                  {point}
                </li>
              ))}
            </ul>
            <p className="pb-4 text-center text-xs font-semibold uppercase tracking-widest text-blue-800">
              (tap to flip back)
            </p>
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goTo(-1)}
            data-testid="flashcard-prev-button"
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
          >
            ‹ Prev
          </button>
          <p
            className="font-mono text-sm font-semibold text-muted-foreground"
            data-testid="flashcard-counter"
          >
            {cardIndex + 1}/{FLASHCARDS.length}
          </p>
          <button
            type="button"
            onClick={() => goTo(1)}
            data-testid="flashcard-next-button"
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
          >
            Next ›
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goTo(1)}
            data-testid="flashcard-review-button"
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:border-amber-400 hover:text-amber-600 active:scale-95"
          >
            Still revising
          </button>
          <button
            type="button"
            onClick={() => goTo(1)}
            data-testid="flashcard-mastered-button"
            className="rounded-full bg-pop px-4 py-2 text-sm font-bold text-white transition-transform hover:bg-pop/90 active:scale-95"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
