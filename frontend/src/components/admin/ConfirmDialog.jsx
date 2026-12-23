import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { btn } from "./buttons";

/**
 * Yes/no confirmation. Props: open, onOpenChange, title, description (node),
 * confirmLabel, danger? (red button), onConfirm (may be async; dialog closes when it
 * resolves and shows the error if it throws), children? (extra body content).
 */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Confirm", danger, onConfirm, children, testId = "confirm-dialog" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm?.();
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="rounded-2xl p-6 sm:max-w-md" data-testid={testId}>
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-semibold text-ink">{title}</DialogTitle>
          {description ? <DialogDescription className="text-sm text-slate-600">{description}</DialogDescription> : null}
        </DialogHeader>
        {children}
        {error ? (
          <p className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={btn.secondary} onClick={() => onOpenChange(false)} data-testid={`${testId}-cancel`}>
            Cancel
          </button>
          <button
            type="button"
            className={cn(danger ? btn.danger : btn.primary)}
            onClick={confirm}
            disabled={busy}
            data-testid={`${testId}-confirm`}
          >
            {busy ? <LoaderCircle className="animate-spin" /> : null}
            {confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
