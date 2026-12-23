import { ArrowDown, ArrowUp, ClipboardCheck, FileText, Layers, ListChecks, LoaderCircle, PlayCircle } from "lucide-react";
import { useState } from "react";
import { btn } from "@/components/admin/buttons";
import { PageHeader as AdminPageHeader } from "@/components/admin/PageHeader";
import { ErrorState as AdminErrorState } from "@/components/admin/QueryState";
import { surface } from "@/components/admin/styles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const LESSON_TYPES = [
  { value: "video", label: "Video lecture", icon: PlayCircle, tint: "bg-blue-50 text-brand", hint: "MP4/HLS, YouTube, Vimeo or Bunny Stream" },
  { value: "notes", label: "Notes PDF", icon: FileText, tint: "bg-amber-50 text-amber-600", hint: "Upload a PDF students read in the app" },
  { value: "mcq_set", label: "MCQ practice", icon: ListChecks, tint: "bg-emerald-50 text-emerald-600", hint: "Untimed questions with explanations" },
  { value: "flashcards", label: "Flashcards", icon: Layers, tint: "bg-violet-50 text-violet-600", hint: "Flip cards for quick revision" },
  { value: "test", label: "Test", icon: ClipboardCheck, tint: "bg-rose-50 text-rose-600", hint: "Timed test with optional negative marking" },
];
export const lessonType = (value) => LESSON_TYPES.find((t) => t.value === value) ?? LESSON_TYPES[0];

export const BDS_YEARS = ["", "1st year", "2nd year", "3rd year", "Final year"];
export const courseTrackLabel = (c) => (c.track === "mds" ? "NEET MDS / NExT" : `${BDS_YEARS[c.bdsYear] ?? ""} BDS`.trim());

export const slugify = (text) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export const formatBytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Move item at `index` by `step` and return the new array. */
export const moveItem = (list, index, step) => {
  const to = index + step;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
};

export function TypeIcon({ type, className }) {
  const t = lessonType(type);
  const Icon = t.icon;
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", t.tint, className)} aria-hidden>
      <Icon className="size-4" />
    </span>
  );
}

/** Content pages' header: breadcrumbs go to the top bar; `children` render under the title. */
export function PageHeader({ crumbs = [], title, actions, children }) {
  return (
    <AdminPageHeader title={title} actions={actions} crumbs={crumbs.length ? crumbs : undefined}>
      {children}
    </AdminPageHeader>
  );
}

export { Chip } from "@/components/admin/StatusBadge";

export function PrimaryButton({ className, busy, children, ...props }) {
  return (
    <Button className={cn(btn.primary, className)} {...props}>
      {busy ? <LoaderCircle className="animate-spin" /> : null}
      {children}
    </Button>
  );
}

export function SecondaryButton({ className, children, ...props }) {
  return (
    <Button variant="outline" className={cn(btn.secondary, className)} {...props}>
      {children}
    </Button>
  );
}

export function IconButton({ label, className, children, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn(btn.icon, "disabled:opacity-30", className)} {...props}>
      {children}
    </button>
  );
}

export function MoveButtons({ index, count, onMove, testid, disabled }) {
  return (
    <span className="flex shrink-0 items-center">
      <IconButton label="Move up" disabled={disabled || index === 0} onClick={() => onMove(index, -1)} data-testid={`${testid}-up`}>
        <ArrowUp className="size-4" />
      </IconButton>
      <IconButton label="Move down" disabled={disabled || index === count - 1} onClick={() => onMove(index, 1)} data-testid={`${testid}-down`}>
        <ArrowDown className="size-4" />
      </IconButton>
    </span>
  );
}

export function Switch({ checked, onChange, label, disabled, size = "md", className, ...props }) {
  const sm = size === "sm";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
        sm ? "h-5 w-9" : "h-6 w-11",
        checked ? "bg-brand" : "bg-slate-200",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "inline-block rounded-full bg-white shadow transition-transform",
          sm ? "size-4" : "size-5",
          checked ? (sm ? "translate-x-4.5" : "translate-x-5.5") : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function SwitchRow({ title, description, checked, onChange, testid }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <span>
        <span className="block text-sm font-semibold text-ink">{title}</span>
        {description ? <span className="mt-1 block text-xs text-slate-500">{description}</span> : null}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} data-testid={testid} />
    </label>
  );
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        "w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors outline-none placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 aria-invalid:border-rose-400 aria-invalid:ring-3 aria-invalid:ring-rose-500/15",
        className,
      )}
      {...props}
    />
  );
}

export function NativeSelect({ className, children, ...props }) {
  return (
    <select
      className={cn(
        "h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none hover:border-slate-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function FieldError({ children }) {
  return children ? (
    <p className="text-xs font-medium text-rose-600" role="alert">
      {children}
    </p>
  ) : null;
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cn(surface, className)} {...props}>
      {children}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div data-testid="content-error">
      <AdminErrorState error={error} onRetry={onRetry} />
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-100", className)} />;
}

/** A small confirm dialog driven by a promise: `const ok = await confirm({...})`. */
export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = (opts) => new Promise((resolve) => setState({ ...opts, resolve }));
  const close = (value) => {
    state?.resolve(value);
    setState(null);
  };
  const dialog = (
    <Dialog open={Boolean(state)} onOpenChange={(open) => !open && close(false)}>
      <DialogContent className="rounded-2xl p-6 sm:max-w-md" data-testid="confirm-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-semibold text-ink">{state?.title}</DialogTitle>
          {state?.description ? <DialogDescription className="text-slate-600">{state.description}</DialogDescription> : null}
        </DialogHeader>
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={() => close(false)} data-testid="confirm-cancel">
            Cancel
          </SecondaryButton>
          <PrimaryButton
            className={state?.danger ? btn.danger : undefined}
            onClick={() => close(true)}
            data-testid="confirm-ok"
          >
            {state?.confirmLabel ?? "Confirm"}
          </PrimaryButton>
        </div>
      </DialogContent>
    </Dialog>
  );
  return [confirm, dialog];
}
