import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardPaste,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BULK_EXAMPLE, parseBulkMcqs } from "./bulkParse";
import {
  Card,
  FieldError,
  IconButton,
  MoveButtons,
  PrimaryButton,
  SecondaryButton,
  Textarea,
  moveItem,
} from "./shared";

const LETTERS = "ABCDEF";
let keySeq = 0;
export const newKey = () => `new-${++keySeq}`;
export const blankQuestion = () => ({
  _key: newKey(),
  stem: "",
  options: ["", "", "", ""],
  answerIndex: 0,
  explanation: "",
});

/** Editable list of MCQs. `errors` maps question index → message(s) from the server's 422. */
export function QuestionsEditor({ questions, onChange, errors = {} }) {
  const [bulkOpen, setBulkOpen] = useState(false);
  const keyOf = (q) => q._key ?? q.id;
  // Long sets start collapsed to one-line summaries; short ones start open.
  const [expanded, setExpanded] = useState(
    () => new Set(questions.length <= 3 ? questions.map(keyOf) : []),
  );
  const isOpen = (q, i) => expanded.has(keyOf(q)) || Boolean(errors[i]);
  const toggle = (q) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(keyOf(q)) ? next.delete(keyOf(q)) : next.add(keyOf(q));
      return next;
    });
  const allOpen =
    questions.length > 0 && questions.every((q) => expanded.has(keyOf(q)));
  const addQuestion = () => {
    const q = blankQuestion();
    setExpanded((prev) => new Set(prev).add(q._key));
    onChange([...questions, q]);
  };
  const update = (i, patch) =>
    onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  return (
    <div className="flex flex-col gap-4" data-testid="questions-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          <span
            className="tabular-nums font-bold text-ink"
            data-testid="question-count"
          >
            {questions.length}
          </span>{" "}
          {questions.length === 1 ? "question" : "questions"}
        </p>
        <div className="flex flex-wrap gap-2">
          {questions.length > 1 ? (
            <SecondaryButton
              onClick={() =>
                setExpanded(allOpen ? new Set() : new Set(questions.map(keyOf)))
              }
              data-testid="questions-toggle-all"
            >
              {allOpen ? (
                <ChevronsDownUp className="size-4" />
              ) : (
                <ChevronsUpDown className="size-4" />
              )}
              {allOpen ? "Collapse all" : "Expand all"}
            </SecondaryButton>
          ) : null}
          <SecondaryButton
            className="h-9"
            onClick={() => setBulkOpen(true)}
            data-testid="bulk-add-open"
          >
            <ClipboardPaste className="size-4" /> Bulk add
          </SecondaryButton>
          <PrimaryButton
            className="h-9"
            onClick={addQuestion}
            data-testid="add-question"
          >
            <Plus className="size-4" /> Add question
          </PrimaryButton>
        </div>
      </div>

      {!questions.length ? (
        <div className="rounded-xl border-2 border-dashed border-blue-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
          No questions yet. Add one, or paste a batch with <b>Bulk add</b>.
        </div>
      ) : null}

      {questions.map((q, i) => {
        const err = errors[i];
        const open = isOpen(q, i);
        const correct = q.options[q.answerIndex];
        return (
          <Card
            key={q._key ?? q.id}
            className={cn(
              "shadow-none",
              open ? "p-4 sm:p-5" : "px-4 py-2.5",
              err && "border-rose-300 ring-2 ring-rose-100",
            )}
            data-testid={`question-${i}`}
          >
            <div
              className={cn(
                "flex items-center justify-between gap-2",
                open && "mb-3",
              )}
            >
              <button
                type="button"
                onClick={() => toggle(q)}
                aria-expanded={open}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                data-testid={`question-${i}-toggle`}
              >
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-slate-400 transition-transform",
                    !open && "-rotate-90",
                  )}
                />
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                  Q{i + 1}
                </span>
                {open ? null : (
                  <>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm",
                        q.stem ? "text-ink" : "text-slate-400 italic",
                      )}
                    >
                      {q.stem || "No question text yet"}
                    </span>
                    {correct ? (
                      <span className="hidden max-w-[40%] shrink-0 items-center gap-1 truncate rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700 sm:inline-flex">
                        <CheckCircle2 className="size-3 shrink-0" />
                        <span className="truncate">
                          {LETTERS[q.answerIndex]}. {correct}
                        </span>
                      </span>
                    ) : null}
                  </>
                )}
              </button>
              <span className="flex items-center">
                <MoveButtons
                  index={i}
                  count={questions.length}
                  testid={`question-${i}`}
                  onMove={(idx, step) =>
                    onChange(moveItem(questions, idx, step))
                  }
                />
                <IconButton
                  label="Delete question"
                  className="hover:bg-rose-50 hover:text-rose-600"
                  onClick={() => onChange(questions.filter((_, j) => j !== i))}
                  data-testid={`question-${i}-delete`}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </span>
            </div>
            {open ? (
              <>
                <Textarea
                  rows={2}
                  value={q.stem}
                  placeholder="Question text"
                  aria-label={`Question ${i + 1} text`}
                  onChange={(e) => update(i, { stem: e.target.value })}
                  data-testid={`question-${i}-stem`}
                />
                <div
                  className="mt-3 flex flex-col gap-2"
                  role="radiogroup"
                  aria-label={`Options for question ${i + 1}`}
                >
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <label
                        className={cn(
                          "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border-2 tabular-nums text-xs font-bold transition",
                          q.answerIndex === oi
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-200 bg-white text-slate-500 hover:border-emerald-400 hover:text-emerald-600",
                        )}
                        title="Mark as correct"
                      >
                        <input
                          type="radio"
                          name={`correct-${q._key ?? q.id}`}
                          className="sr-only"
                          checked={q.answerIndex === oi}
                          onChange={() => update(i, { answerIndex: oi })}
                          aria-label={`Option ${LETTERS[oi]} is correct`}
                          data-testid={`question-${i}-correct-${oi}`}
                        />
                        {q.answerIndex === oi ? (
                          <CheckCircle2 className="size-4" />
                        ) : (
                          LETTERS[oi]
                        )}
                      </label>
                      <Input
                        value={opt}
                        placeholder={`Option ${LETTERS[oi]}`}
                        aria-label={`Question ${i + 1} option ${LETTERS[oi]}`}
                        className="h-8 rounded-lg border-slate-200"
                        onChange={(e) =>
                          update(i, {
                            options: q.options.map((o, k) =>
                              k === oi ? e.target.value : o,
                            ),
                          })
                        }
                        data-testid={`question-${i}-option-${oi}`}
                      />
                      <IconButton
                        label={`Remove option ${LETTERS[oi]}`}
                        disabled={q.options.length <= 2}
                        onClick={() => {
                          const options = q.options.filter((_, k) => k !== oi);
                          const answerIndex =
                            q.answerIndex === oi
                              ? 0
                              : q.answerIndex > oi
                                ? q.answerIndex - 1
                                : q.answerIndex;
                          update(i, { options, answerIndex });
                        }}
                        data-testid={`question-${i}-remove-option-${oi}`}
                      >
                        <X className="size-4" />
                      </IconButton>
                    </div>
                  ))}
                  {q.options.length < 6 ? (
                    <button
                      type="button"
                      className="ml-10 self-start rounded-md px-2 py-1 text-xs font-medium text-brand hover:bg-blue-50"
                      onClick={() => update(i, { options: [...q.options, ""] })}
                      data-testid={`question-${i}-add-option`}
                    >
                      + Add option
                    </button>
                  ) : null}
                </div>
                <Textarea
                  className="mt-3"
                  rows={2}
                  value={q.explanation}
                  placeholder="Explanation shown after answering (optional)"
                  aria-label={`Question ${i + 1} explanation`}
                  onChange={(e) => update(i, { explanation: e.target.value })}
                  data-testid={`question-${i}-explanation`}
                />
                {err ? (
                  <div
                    className="mt-3 flex items-start gap-2 text-xs font-semibold text-rose-600"
                    role="alert"
                    data-testid={`question-${i}-error`}
                  >
                    <AlertCircle className="mt-px size-3.5 shrink-0" />{" "}
                    {[...new Set([].concat(err))].join(" · ")}
                  </div>
                ) : null}
              </>
            ) : null}
          </Card>
        );
      })}

      {questions.length > 2 ? (
        <SecondaryButton className="h-9 self-center" onClick={addQuestion}>
          <Plus className="size-4" /> Add question
        </SecondaryButton>
      ) : null}

      <BulkAddDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        onAdd={(parsed) => {
          onChange([
            ...questions,
            ...parsed.map(({ errors: _e, ...q }) => ({ ...q, _key: newKey() })),
          ]);
          setBulkOpen(false);
        }}
      />
    </div>
  );
}

function BulkAddDialog({ open, onOpenChange, onAdd }) {
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseBulkMcqs(text), [text]);
  const valid = parsed.filter((q) => !q.errors.length);
  const invalid = parsed.length - valid.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl p-5 sm:max-w-3xl sm:p-6"
        data-testid="bulk-dialog"
      >
        <DialogHeader>
          <DialogTitle className="font-heading text-xl font-semibold text-ink">
            Bulk add questions
          </DialogTitle>
          <DialogDescription className="text-slate-600">
            One question per block, a blank line between questions. Options
            start with <code className="font-mono">A)</code>{" "}
            <code className="font-mono">B)</code> …; put{" "}
            <code className="font-mono">*</code> before the letter (or at the
            end of the line) for the correct one. An optional{" "}
            <code className="font-mono">Explanation:</code> line goes last.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Paste questions</span>
              <button
                type="button"
                className="text-xs font-bold text-brand hover:underline"
                onClick={() => setText(BULK_EXAMPLE)}
                data-testid="bulk-example"
              >
                Insert example
              </button>
            </div>
            <Textarea
              rows={16}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={BULK_EXAMPLE}
              className="min-h-64 font-mono text-xs"
              aria-label="Paste questions"
              data-testid="bulk-text"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-medium">
              Preview{" "}
              {parsed.length ? (
                <span
                  className="tabular-nums text-xs text-slate-500"
                  data-testid="bulk-summary"
                >
                  · {valid.length} ready
                  {invalid ? `, ${invalid} with problems` : ""}
                </span>
              ) : null}
            </span>
            <div
              className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto rounded-2xl bg-slate-50 p-2"
              data-testid="bulk-preview"
            >
              {!parsed.length ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  Parsed questions appear here.
                </p>
              ) : null}
              {parsed.map((q, i) => (
                <div
                  key={i}
                  className={cn(
                    "rounded-xl border bg-white p-3 text-xs",
                    q.errors.length ? "border-rose-300" : "border-slate-200/80",
                  )}
                >
                  <p className="font-bold text-ink">
                    <span className="tabular-nums text-slate-400">
                      {i + 1}.
                    </span>{" "}
                    {q.stem || (
                      <i className="text-slate-400">No question text</i>
                    )}
                  </p>
                  <ul className="mt-1.5 grid gap-0.5">
                    {q.options.map((o, oi) => (
                      <li
                        key={oi}
                        className={cn(
                          oi === q.answerIndex
                            ? "font-bold text-emerald-700"
                            : "text-slate-600",
                        )}
                      >
                        {LETTERS[oi] ?? "?"}) {o}{" "}
                        {oi === q.answerIndex ? "✓" : ""}
                      </li>
                    ))}
                  </ul>
                  {q.explanation ? (
                    <p className="mt-1.5 text-slate-500 italic">
                      {q.explanation}
                    </p>
                  ) : null}
                  {q.errors.length ? (
                    <p className="mt-1.5 font-semibold text-rose-600">
                      {q.errors.join(" · ")}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
        <FieldError>
          {invalid
            ? "Questions with problems are skipped — fix them in the text to include them."
            : null}
        </FieldError>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={() => onOpenChange(false)}>
            Cancel
          </SecondaryButton>
          <PrimaryButton
            disabled={!valid.length}
            onClick={() => {
              onAdd(valid);
              setText("");
            }}
            data-testid="bulk-add-confirm"
          >
            Add {valid.length || ""}{" "}
            {valid.length === 1 ? "question" : "questions"}
          </PrimaryButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
