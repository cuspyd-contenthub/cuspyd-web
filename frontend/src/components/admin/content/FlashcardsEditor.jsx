import { AlertCircle, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { newKey } from "./QuestionsEditor";
import { Card, IconButton, MoveButtons, PrimaryButton, SecondaryButton, Textarea, moveItem } from "./shared";

export const blankCard = () => ({ _key: newKey(), front: "", backTitle: "", backPoints: [""] });

export function FlashcardsEditor({ cards, onChange, errors = {} }) {
  const update = (i, patch) => onChange(cards.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="flex flex-col gap-4" data-testid="flashcards-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          <span className="tabular-nums font-bold text-ink" data-testid="card-count">
            {cards.length}
          </span>{" "}
          {cards.length === 1 ? "card" : "cards"}
        </p>
        <PrimaryButton className="h-9" onClick={() => onChange([...cards, blankCard()])} data-testid="add-card">
          <Plus className="size-4" /> Add card
        </PrimaryButton>
      </div>
      {!cards.length ? (
        <div className="rounded-xl border-2 border-dashed border-blue-200 bg-slate-50 p-8 text-center text-sm text-slate-600">No cards yet.</div>
      ) : null}
      {cards.map((c, i) => {
        const err = errors[i];
        return (
          <Card key={c._key ?? c.id} className={cn("p-4 shadow-none sm:p-5", err && "border-rose-300 ring-2 ring-rose-100")} data-testid={`card-${i}`}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="rounded-full bg-violet-50 px-3 py-1 tabular-nums text-xs font-bold text-violet-600">Card {i + 1}</span>
              <span className="flex items-center">
                <MoveButtons index={i} count={cards.length} testid={`card-${i}`} onMove={(idx, step) => onChange(moveItem(cards, idx, step))} />
                <IconButton
                  label="Delete card"
                  className="hover:bg-rose-50 hover:text-rose-600"
                  onClick={() => onChange(cards.filter((_, j) => j !== i))}
                  data-testid={`card-${i}-delete`}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </span>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor={`card-${i}-front`}>Front (question)</Label>
                <Textarea
                  id={`card-${i}-front`}
                  rows={4}
                  value={c.front}
                  onChange={(e) => update(i, { front: e.target.value })}
                  data-testid={`card-${i}-front`}
                />
              </div>
              <div className="flex flex-col gap-2 rounded-2xl bg-slate-50 p-3">
                <Label htmlFor={`card-${i}-title`}>Answer title</Label>
                <Input
                  id={`card-${i}-title`}
                  value={c.backTitle}
                  className="h-9 rounded-xl bg-white"
                  onChange={(e) => update(i, { backTitle: e.target.value })}
                  data-testid={`card-${i}-title`}
                />
                <span className="mt-1 text-sm font-medium">Key points</span>
                {c.backPoints.map((p, pi) => (
                  <div key={pi} className="flex items-center gap-1.5">
                    <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                    <Input
                      value={p}
                      aria-label={`Card ${i + 1} point ${pi + 1}`}
                      className="h-9 rounded-xl bg-white"
                      onChange={(e) => update(i, { backPoints: c.backPoints.map((x, k) => (k === pi ? e.target.value : x)) })}
                      data-testid={`card-${i}-point-${pi}`}
                    />
                    <IconButton
                      label={`Remove point ${pi + 1}`}
                      onClick={() => update(i, { backPoints: c.backPoints.filter((_, k) => k !== pi) })}
                      data-testid={`card-${i}-remove-point-${pi}`}
                    >
                      <X className="size-4" />
                    </IconButton>
                  </div>
                ))}
                {c.backPoints.length < 12 ? (
                  <button
                    type="button"
                    className="self-start rounded-full px-2 py-1 text-xs font-bold text-brand hover:bg-white"
                    onClick={() => update(i, { backPoints: [...c.backPoints, ""] })}
                    data-testid={`card-${i}-add-point`}
                  >
                    + Add point
                  </button>
                ) : null}
              </div>
            </div>
            {err ? (
              <div className="mt-3 flex items-start gap-2 text-xs font-semibold text-rose-600" role="alert" data-testid={`card-${i}-error`}>
                <AlertCircle className="mt-px size-3.5 shrink-0" /> {[...new Set([].concat(err))].join(" · ")}
              </div>
            ) : null}
          </Card>
        );
      })}
      {cards.length > 2 ? (
        <SecondaryButton className="h-9 self-center" onClick={() => onChange([...cards, blankCard()])}>
          <Plus className="size-4" /> Add card
        </SecondaryButton>
      ) : null}
    </div>
  );
}
