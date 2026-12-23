import { LoaderCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { btn } from "./buttons";

/**
 * Dialog wrapping a <form>. Props: open, onOpenChange, title, description?, onSubmit() (form submit,
 * default prevented), submitLabel, busy, error? (string shown above the buttons), wide? (larger dialog),
 * testId, children (the fields).
 */
export function FormDialog({ open, onOpenChange, title, description, onSubmit, submitLabel = "Save", busy, error, wide, testId = "form-dialog", children }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-h-[92svh] overflow-y-auto rounded-2xl p-5 sm:p-6", wide ? "sm:max-w-2xl" : "sm:max-w-lg")} data-testid={testId}>
        <DialogHeader className="pr-8">
          <DialogTitle className="font-heading text-lg font-semibold text-ink">{title}</DialogTitle>
          {description ? <DialogDescription className="text-sm text-slate-600">{description}</DialogDescription> : null}
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {children}
          {error ? (
            <p className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert" data-testid={`${testId}-error`}>
              {error}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" className={btn.secondary} onClick={() => onOpenChange(false)} data-testid={`${testId}-cancel`}>
              Cancel
            </button>
            <button type="submit" className={btn.primary} disabled={busy} data-testid={`${testId}-submit`}>
              {busy ? <LoaderCircle className="animate-spin" /> : null}
              {submitLabel}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Turn an ApiError's 422 `fields` into { field: "first message" }. */
export function fieldErrors(error) {
  const fields = error?.body?.fields ?? {};
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Array.isArray(v) ? v[0] : String(v)]));
}
