import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Check, ChevronRight, LoaderCircle, RotateCcw, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { BTN_PRIMARY, BTN_SECONDARY } from "@/components/student/kit";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

/** Option button shared by the MCQ and test players (McqDemo look). */
export function OptionButton({ index, option, selected, revealed, isCorrect, disabled, onSelect, testid }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      data-testid={testid}
      aria-pressed={selected}
      className={cn(
        "flex items-center gap-3 rounded-xl border p-3.5 text-left text-sm font-semibold transition-all disabled:cursor-default sm:text-base",
        !revealed && selected && "border-brand bg-blue-50 text-brand",
        !revealed && !selected && "border-slate-200 bg-white text-slate-700 hover:border-brand/50 hover:bg-slate-50",
        revealed && isCorrect && "border-emerald-500 bg-emerald-50 text-emerald-800",
        revealed && selected && !isCorrect && "border-rose-400 bg-rose-50 text-rose-800",
        revealed && !isCorrect && !selected && "border-slate-200 text-slate-400",
      )}
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg tabular-nums text-xs font-bold",
          revealed && isCorrect
            ? "bg-emerald-500 text-white"
            : revealed && selected
              ? "bg-rose-500 text-white"
              : selected
                ? "bg-brand text-blue-50"
                : "bg-slate-100 text-slate-500",
        )}
      >
        {revealed && isCorrect ? <Check className="size-4" /> : revealed && selected ? <X className="size-4" /> : OPTION_LETTERS[index]}
      </span>
      {option}
    </button>
  );
}

export function Explanation({ children }) {
  if (!children) return null;
  return (
    <div className="mt-4 animate-pop-in rounded-xl border border-sky-200 bg-sky-50 p-4" data-testid="mcq-explanation">
      <p className="text-sm font-bold text-ink">Explanation.</p>
      <p className="mt-1 text-sm leading-relaxed text-slate-700">{children}</p>
    </div>
  );
}

export function DailyLimitPanel({ onBack }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-8 text-center" data-testid="mcq-daily-limit">
      <span className="grid size-12 place-items-center rounded-2xl bg-white text-brand shadow-sm">
        <Sparkles className="size-6" />
      </span>
      <p className="font-heading text-2xl font-black text-ink">That's today's free questions</p>
      <p className="max-w-sm text-sm leading-relaxed text-slate-600">
        Free accounts get a daily batch of practice MCQs. Upgrade for unlimited practice across every subject, or come back tomorrow for a fresh batch.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link to="/app/plans" className={BTN_PRIMARY} data-testid="mcq-limit-upgrade">
          See plans <ArrowRight className="size-4" />
        </Link>
        {onBack ? (
          <button type="button" onClick={onBack} className={BTN_SECONDARY}>
            Review answers
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function McqPlayer({ questions, freeMcqsLeftToday, onFinished }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [score, setScore] = useState({ correct: 0, answered: 0 });
  const [finished, setFinished] = useState(false);
  const [left, setLeft] = useState(freeMcqsLeftToday);
  const [limitHit, setLimitHit] = useState(freeMcqsLeftToday === 0);
  const question = questions[index];

  const answer = useMutation({
    mutationFn: () => api.post(`/questions/${question.id}/answer`, { selectedIndex: selected }),
    onSuccess: (res) => {
      setResult(res);
      setLeft(res.freeMcqsLeftToday);
      setScore((s) => ({ correct: s.correct + (res.correct ? 1 : 0), answered: s.answered + 1 }));
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === "daily_limit") {
        setLeft(0);
        setLimitHit(true);
      } else toast.error(errorMessage(err));
    },
  });

  const next = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
      onFinished?.();
      return;
    }
    if (left === 0) {
      setLimitHit(true);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
    setResult(null);
  };

  const restart = () => {
    setIndex(0);
    setSelected(null);
    setResult(null);
    setScore({ correct: 0, answered: 0 });
    setFinished(false);
    if (left === 0) setLimitHit(true);
  };

  if (!questions.length) {
    return <p className="rounded-2xl bg-sky p-6 text-center text-sm text-slate-500">No questions in this set yet.</p>;
  }

  const leftChip =
    left !== null && left !== undefined ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-brand" data-testid="mcq-free-left">
        <Sparkles className="size-3.5" />
        {left} free question{left === 1 ? "" : "s"} left today
      </span>
    ) : null;

  if (limitHit && !finished) {
    return (
      <div className="flex flex-col gap-4">
        <DailyLimitPanel />
      </div>
    );
  }

  if (finished) {
    const pct = score.answered ? Math.round((score.correct / score.answered) * 100) : 0;
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-8 text-center" data-testid="mcq-finished-panel">
        <p className="font-heading text-2xl font-black text-brand">{pct >= 70 ? "Nice work!" : "Set complete"}</p>
        <p className="tabular-nums text-5xl font-bold tracking-tight text-ink" data-testid="mcq-score">
          {score.correct}/{questions.length}
        </p>
        <p className="max-w-sm text-sm leading-relaxed text-slate-600">
          You answered {score.answered} of {questions.length} questions, {pct}% correct. Every answer feeds your accuracy on the dashboard.
        </p>
        <button type="button" onClick={restart} className={BTN_PRIMARY} data-testid="mcq-restart-button">
          <RotateCcw className="size-4" /> Try again
        </button>
      </div>
    );
  }

  return (
    <div data-testid="mcq-player">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="tabular-nums text-[11px] font-semibold uppercase tracking-widest text-muted-foreground" data-testid="mcq-counter">
          Question {index + 1} of {questions.length}
        </p>
        {leftChip}
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {questions.map((q, i) => (
          <span key={q.id} className={cn("h-1.5 flex-1 rounded-full", i < index ? "bg-brand" : i === index ? "bg-brand/50" : "bg-blue-100")} />
        ))}
      </div>
      <h3 className="mt-4 font-heading text-lg font-bold leading-snug text-ink sm:text-xl" data-testid="mcq-question">
        {question.stem}
      </h3>
      <div className="mt-5 flex flex-col gap-2.5">
        {question.options.map((option, i) => (
          <OptionButton
            key={i}
            index={i}
            option={option}
            selected={selected === i}
            revealed={Boolean(result)}
            isCorrect={result?.answerIndex === i}
            disabled={Boolean(result) || answer.isPending}
            onSelect={() => setSelected(i)}
            testid={`mcq-option-${OPTION_LETTERS[i].toLowerCase()}`}
          />
        ))}
      </div>
      {result ? (
        <>
          <p className={cn("mt-4 text-sm font-bold", result.correct ? "text-emerald-700" : "text-rose-600")} data-testid="mcq-verdict">
            {result.correct ? "Correct!" : `Not quite. The answer is ${OPTION_LETTERS[result.answerIndex]}.`}
          </p>
          <Explanation>{result.explanation}</Explanation>
        </>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        {result ? (
          <button type="button" onClick={next} className={BTN_PRIMARY} data-testid="mcq-next-button">
            {index + 1 >= questions.length ? "Finish set" : "Next question"}
            <ChevronRight className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => answer.mutate()}
            disabled={selected === null || answer.isPending}
            className={cn(BTN_PRIMARY, "disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:opacity-100")}
            data-testid="mcq-submit-button"
          >
            {answer.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
            Submit answer
          </button>
        )}
      </div>
    </div>
  );
}
