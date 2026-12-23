import { useMutation, useQuery } from "@tanstack/react-query";
import { AlarmClock, ArrowLeft, ArrowRight, CircleCheck, CircleMinus, CircleX, Flag, ListOrdered, LoaderCircle, Play, RotateCcw, Timer } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BTN_PRIMARY, BTN_SECONDARY, Chip, retryServerErrors, useInvalidateLearning } from "@/components/student/kit";
import { Explanation, OPTION_LETTERS, OptionButton } from "@/components/student/players/McqPlayer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const storageKey = (attemptId) => `cuspyd-test-${attemptId}`;

const clock = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export function TestPlayer({ lessonId, test }) {
  const [attempt, setAttempt] = useState(null);
  const [result, setResult] = useState(null);
  const invalidate = useInvalidateLearning();

  const start = useMutation({
    mutationFn: () => api.post(`/tests/${lessonId}/attempts`),
    onSuccess: (data) => {
      setResult(null);
      setAttempt(data);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onSubmitted = (res) => {
    setResult(res);
    setAttempt(null);
    invalidate();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (attempt) return <Exam lessonId={lessonId} attempt={attempt} negativeMarks={test.negativeMarks} onSubmitted={onSubmitted} onExpiredAttempt={() => setAttempt(null)} />;
  if (result) return <Results lessonId={lessonId} result={result} onRetry={() => start.mutate()} retrying={start.isPending} />;
  return <Intro test={test} onStart={() => start.mutate()} starting={start.isPending} />;
}

function Intro({ test, onStart, starting }) {
  const best = test.attempts.length ? Math.max(...test.attempts.map((a) => a.score)) : null;
  return (
    <div data-testid="test-intro">
      <div className="grid gap-3 sm:grid-cols-3">
        <Fact icon={ListOrdered} label="Questions" value={test.questionCount} />
        <Fact icon={Timer} label="Duration" value={`${test.durationMin} min`} />
        <Fact icon={CircleMinus} label="Negative marking" value={test.negativeMarks ? `−${test.negativeMarks} per wrong` : "None"} />
      </div>
      <ul className="mt-5 flex flex-col gap-1.5 text-sm text-slate-600">
        <li>• One question at a time; jump around with the question palette.</li>
        <li>• The timer keeps running if you leave. The test submits itself when time is up.</li>
        <li>• You'll see every answer with explanations, and where you rank, at the end.</li>
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onStart} disabled={starting || !test.questionCount} className={BTN_PRIMARY} data-testid="test-start-button">
          {starting ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="size-4 fill-white" />}
          {test.attempts.length ? "Take the test again" : "Start test"}
        </button>
        {best !== null ? <Chip tone="green">Best score {best}%</Chip> : null}
      </div>

      {test.attempts.length ? (
        <div className="mt-8">
          <p className="tabular-nums text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Previous attempts</p>
          <ul className="mt-3 flex flex-col gap-2" data-testid="test-previous-attempts">
            {test.attempts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <span className="text-slate-600">{formatDateTime(a.submittedAt)}</span>
                <span className="flex items-center gap-3">
                  <span className="hidden tabular-nums text-xs text-slate-500 sm:inline">
                    {a.correct} right · {a.wrong} wrong
                  </span>
                  <span className="tabular-nums font-bold text-ink">{a.score}%</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5 text-brand" /> {label}
      </p>
      <p className="mt-1 tabular-nums text-xl font-bold tracking-tight text-ink">{value}</p>
    </div>
  );
}

function Exam({ lessonId, attempt, negativeMarks, onSubmitted, onExpiredAttempt }) {
  const { questions, attemptId } = attempt;
  const endsAt = useMemo(() => new Date(attempt.endsAt).getTime(), [attempt.endsAt]);
  const [answers, setAnswers] = useState(() => {
    try {
      return { ...(attempt.answers ?? {}), ...JSON.parse(localStorage.getItem(storageKey(attemptId)) ?? "{}") };
    } catch {
      return attempt.answers ?? {};
    }
  });
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState(endsAt - Date.now());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    localStorage.setItem(storageKey(attemptId), JSON.stringify(answers));
  }, [answers, attemptId]);

  const submit = useMutation({
    mutationFn: () => api.put(`/tests/${lessonId}/attempts/${attemptId}`, { answers: answersRef.current }),
    onSuccess: (res) => {
      localStorage.removeItem(storageKey(attemptId));
      setConfirmOpen(false);
      onSubmitted(res);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        localStorage.removeItem(storageKey(attemptId));
        toast.info("This attempt was already submitted.");
        onExpiredAttempt();
        return;
      }
      submittedRef.current = false;
      toast.error(errorMessage(err));
    },
  });

  const doSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    submit.mutate();
  }, [submit]);

  // Countdown; submit automatically at zero.
  useEffect(() => {
    const id = window.setInterval(() => {
      const left = endsAt - Date.now();
      setRemaining(left);
      if (left <= 0) {
        window.clearInterval(id);
        toast.info("Time's up — submitting your answers.");
        doSubmit();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [endsAt, doSubmit]);

  const q = questions[current];
  const answeredCount = questions.filter((x) => answers[x.id] !== undefined).length;
  const unanswered = questions.length - answeredCount;
  const low = remaining < 60_000;

  const choose = (i) => setAnswers((a) => ({ ...a, [q.id]: i }));
  const clear = () =>
    setAnswers((a) => {
      const next = { ...a };
      delete next[q.id];
      return next;
    });

  return (
    <div data-testid="test-exam">
      <div className="sticky top-16 z-10 -mx-5 -mt-5 mb-5 flex rounded-t-3xl sm:-mt-8 items-center justify-between gap-3 border-b border-blue-100 bg-white/90 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <p className="tabular-nums text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {answeredCount}/{questions.length} answered
        </p>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 tabular-nums text-sm font-bold",
            low ? "animate-pulse bg-rose-50 text-rose-600" : "bg-ink text-white",
          )}
          data-testid="test-timer"
          aria-live="off"
        >
          <AlarmClock className="size-4" /> {clock(remaining)}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
        <div>
          <p className="tabular-nums text-[11px] font-semibold uppercase tracking-widest text-muted-foreground" data-testid="test-counter">
            Question {current + 1} of {questions.length}
          </p>
          <h3 className="mt-2 font-heading text-lg font-bold leading-snug text-ink sm:text-xl" data-testid="test-question">
            {q.stem}
          </h3>
          <div className="mt-5 flex flex-col gap-2.5">
            {q.options.map((option, i) => (
              <OptionButton
                key={i}
                index={i}
                option={option}
                selected={answers[q.id] === i}
                revealed={false}
                onSelect={() => choose(i)}
                testid={`test-option-${OPTION_LETTERS[i].toLowerCase()}`}
              />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button type="button" onClick={() => setCurrent((c) => c - 1)} disabled={current === 0} className={BTN_SECONDARY} data-testid="test-prev">
                <ArrowLeft className="size-4" /> Prev
              </button>
              {current + 1 < questions.length ? (
                <button type="button" onClick={() => setCurrent((c) => c + 1)} className={BTN_SECONDARY} data-testid="test-next">
                  Next <ArrowRight className="size-4" />
                </button>
              ) : null}
            </div>
            {answers[q.id] !== undefined ? (
              <button type="button" onClick={clear} className="text-sm font-semibold text-slate-500 hover:text-rose-600" data-testid="test-clear">
                Clear answer
              </button>
            ) : null}
          </div>
        </div>

        <aside className="rounded-2xl border border-blue-100 bg-sky/60 p-4">
          <p className="tabular-nums text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Question palette</p>
          <div className="mt-3 grid grid-cols-6 gap-2 lg:grid-cols-5" data-testid="test-palette">
            {questions.map((x, i) => (
              <button
                key={x.id}
                type="button"
                onClick={() => setCurrent(i)}
                data-testid={`test-palette-${i + 1}`}
                aria-label={`Question ${i + 1}${answers[x.id] !== undefined ? ", answered" : ""}`}
                aria-current={i === current}
                className={cn(
                  "grid aspect-square place-items-center rounded-lg tabular-nums text-xs font-bold transition-all",
                  answers[x.id] !== undefined ? "bg-brand text-white" : "border border-slate-200 bg-white text-slate-500 hover:border-brand",
                  i === current && "ring-2 ring-pop ring-offset-2 ring-offset-sky",
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-1.5 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="size-3 rounded bg-brand" /> Answered
            </span>
            <span className="flex items-center gap-2">
              <span className="size-3 rounded border border-slate-300 bg-white" /> Not answered
            </span>
          </div>
          <button type="button" onClick={() => setConfirmOpen(true)} className={cn(BTN_PRIMARY, "mt-5 w-full")} data-testid="test-submit-button">
            <Flag className="size-4" /> Submit test
          </button>
        </aside>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="rounded-[1.5rem] p-6 sm:max-w-md" data-testid="test-confirm-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl font-extrabold text-ink">Submit your test?</DialogTitle>
            <DialogDescription>
              {unanswered
                ? `You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. `
                : "You've answered every question. "}
              {negativeMarks ? `Wrong answers cost ${negativeMarks} marks each. ` : ""}
              You can't change answers after submitting.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setConfirmOpen(false)} className={BTN_SECONDARY} data-testid="test-confirm-cancel">
              Keep going
            </button>
            <button type="button" onClick={doSubmit} disabled={submit.isPending} className={BTN_PRIMARY} data-testid="test-confirm-submit">
              {submit.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
              Submit now
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Results({ lessonId, result, onRetry, retrying }) {
  return (
    <div data-testid="test-results">
      <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr]">
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">Score</p>
          <p className="mt-1 tabular-nums text-4xl font-bold tracking-tight text-brand" data-testid="test-score">
            {result.score}%
          </p>
        </div>
        <ResultTile icon={CircleCheck} label="Correct" value={result.correct} tone="text-emerald-600" />
        <ResultTile icon={CircleX} label="Wrong" value={result.wrong} tone="text-rose-500" />
        <ResultTile icon={CircleMinus} label="Skipped" value={result.unanswered} tone="text-slate-400" />
      </div>

      <section className="mt-8">
        <h3 className="font-heading text-lg font-extrabold tracking-tight text-ink">Leaderboard</h3>
        <Leaderboard lessonId={lessonId} score={result.score} />
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-lg font-extrabold tracking-tight text-ink">Review your answers</h3>
          <button type="button" onClick={onRetry} disabled={retrying} className={BTN_SECONDARY} data-testid="test-retry">
            <RotateCcw className="size-4" /> Retake test
          </button>
        </div>
        <ol className="mt-4 flex flex-col gap-4" data-testid="test-review">
          {result.review.map((item, n) => (
            <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-heading font-bold leading-snug text-ink">
                  <span className="mr-2 tabular-nums text-xs text-slate-400">Q{n + 1}</span>
                  {item.stem}
                </p>
                <Chip tone={item.selectedIndex === null ? "slate" : item.correct ? "green" : "rose"} className="shrink-0">
                  {item.selectedIndex === null ? "Skipped" : item.correct ? "Correct" : "Wrong"}
                </Chip>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {item.options.map((option, i) => (
                  <OptionButton
                    key={i}
                    index={i}
                    option={option}
                    selected={item.selectedIndex === i}
                    revealed
                    isCorrect={item.answerIndex === i}
                    disabled
                  />
                ))}
              </div>
              <Explanation>{item.explanation}</Explanation>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function ResultTile({ icon: Icon, label, value, tone }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        <Icon className={cn("size-3.5", tone)} /> {label}
      </p>
      <p className="mt-1 tabular-nums text-3xl font-bold tracking-tight text-ink">{value}</p>
    </div>
  );
}

/** Real leaderboard in the LeaderboardDemo style, "You" highlighted. */
export function Leaderboard({ lessonId, score }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["leaderboard", lessonId, score],
    queryFn: () => api.get(`/tests/${lessonId}/leaderboard`),
    retry: retryServerErrors,
  });
  if (isLoading) return <div className="mt-4 h-40 animate-pulse rounded-2xl bg-blue-100/60" />;
  if (error) return <p className="mt-4 text-sm text-rose-600">{errorMessage(error)}</p>;
  return (
    <div className="mt-4" data-testid="leaderboard">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5" data-testid="leaderboard-your-score">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your best score</p>
          <p className="mt-1 tabular-nums text-3xl font-bold tracking-tight text-ink">{data.you ? `${data.you.score}%` : "–"}</p>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5" data-testid="leaderboard-your-rank">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">Your rank</p>
          <p className="mt-1 tabular-nums text-3xl font-bold tracking-tight text-brand">
            {data.you ? `#${data.you.rank}` : "–"}
            <span className="ml-2 text-sm font-semibold text-slate-500">of {data.participants}</span>
          </p>
        </div>
      </div>
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white px-2">
        <Table data-testid="leaderboard-table">
          <TableHeader>
            <TableRow>
              <TableHead className="tabular-nums text-[11px] uppercase tracking-widest">Rank</TableHead>
              <TableHead className="tabular-nums text-[11px] uppercase tracking-widest">Student</TableHead>
              <TableHead className="text-right tabular-nums text-[11px] uppercase tracking-widest">Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.top.map((row) => (
              <TableRow key={`${row.rank}-${row.name}`} className={cn(row.isYou && "bg-blue-100 font-bold hover:bg-blue-100")} data-testid={row.isYou ? "leaderboard-row-you" : undefined}>
                <TableCell className="tabular-nums text-sm">#{row.rank}</TableCell>
                <TableCell className="text-sm">{row.name}</TableCell>
                <TableCell className="text-right tabular-nums text-sm">{row.score}%</TableCell>
              </TableRow>
            ))}
            {data.you && !data.top.some((r) => r.isYou) ? (
              <TableRow className="bg-blue-100 font-bold" data-testid="leaderboard-row-you">
                <TableCell className="tabular-nums text-sm">#{data.you.rank}</TableCell>
                <TableCell className="text-sm">You</TableCell>
                <TableCell className="text-right tabular-nums text-sm">{data.you.score}%</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
