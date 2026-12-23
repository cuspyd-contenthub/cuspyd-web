import { Check, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const QUIZ_QUESTIONS = [
  {
    question:
      "High-copper amalgam is preferred mainly because it eliminates which phase?",
    options: [
      "Gamma-1 (Ag-Hg)",
      "Gamma-2 (Sn-Hg)",
      "Epsilon (Cu-Sn)",
      "Eta (Cu6Sn5)",
    ],
    answer: 1,
    explanation:
      "Gamma-2 is the weak, corrosion-prone tin–mercury phase. High-copper alloys eliminate it, improving strength, corrosion resistance and creep.",
  },
  {
    question: "Which cells are responsible for bone resorption?",
    options: [
      "Osteoblasts",
      "Osteoclasts",
      "Osteocytes",
      "Osteoprogenitor cells",
    ],
    answer: 1,
    explanation:
      "Osteoclasts are the monocyte–macrophage-lineage cells that resorb bone. They sit in Howship's lacunae and secrete acids and cathepsin K to dissolve mineral and matrix.",
  },
  {
    question:
      "Which dental cement bonds chemically to tooth structure and releases fluoride?",
    options: [
      "Zinc phosphate",
      "Zinc oxide eugenol",
      "Glass ionomer cement (GIC)",
      "Zinc polycarboxylate",
    ],
    answer: 2,
    explanation:
      "GIC's polyacrylate chains bond chemically to calcium in enamel and dentine, and the glass phase releases fluoride over the restoration's life.",
  },
];

const OPTION_LETTERS = ["A", "B", "C", "D"];

// Three-question practice quiz. Reports each answer via onAnswer(isCorrect).
export function McqDemo({ onAnswer, onRestart }) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [finished, setFinished] = useState(false);
  const current = QUIZ_QUESTIONS[questionIndex];

  const submitAnswer = () => {
    if (selected === null || submitted) return;
    setSubmitted(true);
    onAnswer(selected === current.answer);
  };

  const goToNext = () => {
    if (questionIndex + 1 >= QUIZ_QUESTIONS.length) {
      setFinished(true);
      toast.success(
        "Quiz complete — your score just landed on the leaderboard.",
      );
      return;
    }
    setQuestionIndex((index) => index + 1);
    setSelected(null);
    setSubmitted(false);
  };

  return finished ? (
    <div
      className="flex flex-col items-center gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-8 text-center"
      data-testid="mcq-finished-panel"
    >
      <p className="font-heading text-2xl font-black text-brand">Nice work!</p>
      <p className="max-w-sm text-sm leading-relaxed text-slate-600">
        {"You've finished the practice quiz. Your score is now showing on the "}
        <span className="font-bold text-ink">Tests & leaderboard</span>
        {
          " step below — the same flow students get after every grand test in the app."
        }
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            setQuestionIndex(0);
            setSelected(null);
            setSubmitted(false);
            setFinished(false);
            onRestart();
          }}
          data-testid="mcq-restart-button"
          className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-blue-50 transition-transform hover:bg-brand/90 active:scale-95"
        >
          Try the quiz again
        </button>
      </div>
    </div>
  ) : (
    <div>
      <p
        className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
        data-testid="mcq-counter"
      >
        {"Practice quiz · Question "}
        {questionIndex + 1}
        {" of "}
        {QUIZ_QUESTIONS.length}
      </p>
      <h4
        className="mt-2 font-heading text-lg font-bold leading-snug text-ink sm:text-xl"
        data-testid="mcq-question"
      >
        {current.question}
      </h4>
      <div className="mt-5 flex flex-col gap-2.5">
        {current.options.map((option, index) => {
          const isSelected = selected === index;
          const isCorrect = index === current.answer;
          return (
            <button
              type="button"
              onClick={() => !submitted && setSelected(index)}
              data-testid={`mcq-option-${OPTION_LETTERS[index].toLowerCase()}`}
              aria-pressed={isSelected}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3.5 text-left text-sm font-semibold transition-all sm:text-base",
                !submitted &&
                  isSelected &&
                  "border-brand bg-blue-50 text-brand",
                !submitted &&
                  !isSelected &&
                  "border-slate-200 text-slate-700 hover:border-brand/50 hover:bg-slate-50",
                submitted &&
                  isCorrect &&
                  "border-emerald-500 bg-emerald-50 text-emerald-800",
                submitted &&
                  isSelected &&
                  !isCorrect &&
                  "border-rose-400 bg-rose-50 text-rose-800",
                submitted &&
                  !isCorrect &&
                  !isSelected &&
                  "border-slate-200 text-slate-400",
              )}
              key={option}
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold",
                  submitted && isCorrect
                    ? "bg-emerald-500 text-white"
                    : submitted && isSelected
                      ? "bg-rose-500 text-white"
                      : isSelected
                        ? "bg-brand text-blue-50"
                        : "bg-slate-100 text-slate-500",
                )}
              >
                {submitted && isCorrect ? (
                  <Check className="size-4" />
                ) : submitted && isSelected ? (
                  <X className="size-4" />
                ) : (
                  OPTION_LETTERS[index]
                )}
              </span>
              {option}
            </button>
          );
        })}
      </div>
      {submitted ? (
        <div
          className="mt-4 animate-pop-in rounded-xl border border-sky-200 bg-sky-50 p-4"
          data-testid="mcq-explanation"
        >
          <p className="text-sm font-bold text-ink">Explanation.</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            {current.explanation}
          </p>
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {submitted ? (
          <button
            type="button"
            onClick={goToNext}
            data-testid="mcq-next-button"
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-blue-50 transition-transform hover:bg-brand/90 active:scale-95"
          >
            {questionIndex + 1 >= QUIZ_QUESTIONS.length
              ? "Finish quiz"
              : "Next question"}
            <ChevronRight className="size-4" />
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onAnswer(false);
                goToNext();
              }}
              data-testid="mcq-skip-button"
              className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-500 transition-colors hover:text-brand"
            >
              Skip question
            </button>
            <button
              type="button"
              onClick={submitAnswer}
              disabled={selected === null}
              data-testid="mcq-submit-button"
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-blue-50 transition-all hover:bg-brand/90 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              Submit answer
            </button>
          </>
        )}
      </div>
    </div>
  );
}
