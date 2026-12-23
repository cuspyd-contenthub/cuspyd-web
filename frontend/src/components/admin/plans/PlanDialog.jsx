import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { ApiError, api, errorMessage } from "@/lib/api";
import { LESSON_TYPE_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FormDialog, fieldErrors } from "../FormDialog";
import { CheckboxField, FormField, inputClass } from "../FormField";
import { LESSON_TYPES } from "./planText";

const EMPTY = {
  name: "",
  slug: "",
  blurb: "",
  bdsCoverage: "all",
  coversMds: false,
  unlocks: [...LESSON_TYPES],
  features: [],
  priceMonthly: "",
  priceAnnual: "",
  popular: false,
  active: true,
  sort: 0,
};

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const toForm = (p) => ({ ...p, features: [...(p.features ?? [])], unlocks: [...(p.unlocks ?? [])], priceMonthly: String(p.priceMonthly / 100), priceAnnual: String(p.priceAnnual / 100) });
const rupeesToPaise = (v) => Math.round(Number(v) * 100);

const COVERAGE = [
  { value: "none", label: "No BDS", hint: "MDS only" },
  { value: "own_year", label: "Student's own year", hint: "One BDS year, set at purchase" },
  { value: "all", label: "All BDS years", hint: "Years 1 to Final" },
];

/** Create (plan = null) or edit a plan. Prices are typed in rupees and sent in paise. */
export function PlanDialog({ plan, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [localErrors, setLocalErrors] = useState({});
  const [newFeature, setNewFeature] = useState("");
  const editing = Boolean(plan);

  useEffect(() => {
    if (!open) return;
    setForm(plan ? toForm(plan) : EMPTY);
    setSlugTouched(Boolean(plan));
    setLocalErrors({});
    setNewFeature("");
  }, [open, plan]);

  const save = useMutation({
    mutationFn: (body) => (editing ? api.patch(`/admin/plans/${plan.id}`, body) : api.post("/admin/plans", body)),
    onSuccess: () => {
      toast.success(editing ? "Plan saved" : "Plan created");
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] });
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      onOpenChange(false);
    },
  });
  useEffect(() => {
    if (open) save.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const apiErrs = fieldErrors(save.error);
  if (save.error instanceof ApiError && save.error.status === 409) apiErrs.slug = save.error.message;
  const errs = { ...apiErrs, ...localErrors };
  const generalError = save.error && !Object.keys(apiErrs).length ? errorMessage(save.error) : null;

  const submit = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) e.slug = "Use lowercase letters, numbers and dashes";
    if (form.bdsCoverage === "none" && !form.coversMds) e.bdsCoverage = "A plan must cover BDS, MDS or both";
    if (!form.unlocks.length) e.unlocks = "Unlock at least one lesson type";
    for (const k of ["priceMonthly", "priceAnnual"]) if (!(Number(form[k]) >= 1)) e[k] = "Enter a price of at least ₹1";
    setLocalErrors(e);
    if (Object.keys(e).length) return;
    save.mutate({
      name: form.name.trim(),
      slug: form.slug,
      blurb: form.blurb.trim(),
      bdsCoverage: form.bdsCoverage,
      coversMds: form.coversMds,
      unlocks: LESSON_TYPES.filter((t) => form.unlocks.includes(t)),
      features: form.features.map((f) => f.trim()).filter(Boolean),
      priceMonthly: rupeesToPaise(form.priceMonthly),
      priceAnnual: rupeesToPaise(form.priceAnnual),
      popular: form.popular,
      active: form.active,
      sort: Number(form.sort) || 0,
    });
  };

  const moveFeature = (i, dir) =>
    setForm((f) => {
      const features = [...f.features];
      const j = i + dir;
      if (j < 0 || j >= features.length) return f;
      [features[i], features[j]] = [features[j], features[i]];
      return { ...f, features };
    });
  const addFeature = () => {
    if (!newFeature.trim()) return;
    set({ features: [...form.features, newFeature.trim()] });
    setNewFeature("");
  };

  const monthly = Number(form.priceMonthly);
  const annual = Number(form.priceAnnual);
  const saving = monthly > 0 && annual > 0 ? Math.round((1 - annual / (monthly * 12)) * 100) : null;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Edit ${plan.name}` : "New plan"}
      description={editing ? "Changes show on the website and checkout straight away. Existing access is not affected." : "Plans appear on the pricing page and in the student app when active."}
      onSubmit={submit}
      submitLabel={editing ? "Save plan" : "Create plan"}
      busy={save.isPending}
      error={generalError}
      wide
      testId="plan-dialog"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" htmlFor="plan-name" error={errs.name}>
          <Input
            id="plan-name"
            className={inputClass}
            value={form.name}
            onChange={(e) => set({ name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
            aria-invalid={Boolean(errs.name)}
            data-testid="plan-name-input"
          />
        </FormField>
        <FormField label="Slug" htmlFor="plan-slug" error={errs.slug} hint={editing ? "Changing it breaks links that use the old slug." : "Used in URLs and checkout."}>
          <Input
            id="plan-slug"
            className={cn(inputClass, "tabular-nums")}
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set({ slug: e.target.value.toLowerCase() });
            }}
            aria-invalid={Boolean(errs.slug)}
            data-testid="plan-slug-input"
          />
        </FormField>
      </div>
      <FormField label="Blurb" htmlFor="plan-blurb" error={errs.blurb} hint="One short line under the plan name.">
        <Input id="plan-blurb" className={inputClass} maxLength={300} value={form.blurb} onChange={(e) => set({ blurb: e.target.value })} data-testid="plan-blurb-input" />
      </FormField>

      <FormField label="BDS coverage" error={errs.bdsCoverage}>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="BDS coverage">
          {COVERAGE.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={form.bdsCoverage === c.value}
              onClick={() => set({ bdsCoverage: c.value })}
              className={cn(
                "rounded-xl border-2 px-3 py-2 text-left",
                form.bdsCoverage === c.value ? "border-brand bg-coral-soft" : "border-slate-200 hover:border-brand/50",
              )}
              data-testid={`plan-coverage-${c.value}`}
            >
              <span className="block text-sm font-bold text-ink">{c.label}</span>
              <span className="block text-xs text-slate-500">{c.hint}</span>
            </button>
          ))}
        </div>
      </FormField>
      <CheckboxField id="plan-covers-mds" checked={form.coversMds} onChange={(coversMds) => set({ coversMds })} label="Covers NEET MDS / NExT" description="Unlocks the MDS course for this plan's lesson types." />

      <FormField label="Lesson types unlocked" error={errs.unlocks}>
        <div className="flex flex-wrap gap-2">
          {LESSON_TYPES.map((t) => {
            const on = form.unlocks.includes(t);
            return (
              <label
                key={t}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-1.5 text-xs font-bold",
                  on ? "border-brand bg-coral-soft text-pop" : "border-slate-200 text-slate-600 hover:border-brand/50",
                )}
              >
                <input
                  type="checkbox"
                  className="size-3.5 accent-[#197CD6]"
                  checked={on}
                  onChange={(e) => set({ unlocks: e.target.checked ? [...form.unlocks, t] : form.unlocks.filter((u) => u !== t) })}
                  data-testid={`plan-unlock-${t}`}
                />
                {LESSON_TYPE_LABELS[t]}
              </label>
            );
          })}
        </div>
      </FormField>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["priceMonthly", "Monthly price"],
          ["priceAnnual", "Annual price"],
        ].map(([key, label]) => (
          <FormField key={key} label={label} htmlFor={`plan-${key}`} error={errs[key]}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-semibold text-slate-500">₹</span>
              <Input
                id={`plan-${key}`}
                type="number"
                min={1}
                step="1"
                inputMode="numeric"
                className={cn(inputClass, "pl-7 tabular-nums")}
                value={form[key]}
                onChange={(e) => set({ [key]: e.target.value })}
                aria-invalid={Boolean(errs[key])}
                data-testid={`plan-${key}-input`}
              />
            </div>
          </FormField>
        ))}
        <FormField label="Sort order" htmlFor="plan-sort" error={errs.sort} hint="Lower shows first.">
          <Input id="plan-sort" type="number" className={cn(inputClass, "tabular-nums")} value={form.sort} onChange={(e) => set({ sort: e.target.value })} data-testid="plan-sort-input" />
        </FormField>
      </div>
      {saving != null && saving > 0 ? <p className="-mt-2 text-xs text-slate-500">Annual saves {saving}% against 12 monthly payments.</p> : null}

      <FormField label="Feature bullets" error={errs.features} hint="Shown on the pricing card, in this order. Up to 12.">
        <ul className="flex flex-col gap-1.5" data-testid="plan-features">
          {form.features.map((feat, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <Input
                className={inputClass}
                value={feat}
                aria-label={`Feature ${i + 1}`}
                onChange={(e) => set({ features: form.features.map((x, j) => (j === i ? e.target.value : x)) })}
                data-testid="plan-feature-input"
              />
              <button type="button" onClick={() => moveFeature(i, -1)} disabled={i === 0} className="grid size-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-brand disabled:opacity-30" aria-label="Move up" data-testid="plan-feature-up">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => moveFeature(i, 1)} disabled={i === form.features.length - 1} className="grid size-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-brand disabled:opacity-30" aria-label="Move down" data-testid="plan-feature-down">
                <ArrowDown className="size-4" />
              </button>
              <button type="button" onClick={() => set({ features: form.features.filter((_, j) => j !== i) })} className="grid size-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600" aria-label="Remove" data-testid="plan-feature-remove">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        {form.features.length < 12 ? (
          <div className="flex items-center gap-1.5">
            <Input
              className={inputClass}
              placeholder="Add a feature…"
              value={newFeature}
              onChange={(e) => setNewFeature(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addFeature();
                }
              }}
              data-testid="plan-feature-new"
            />
            <button type="button" onClick={addFeature} className="grid size-8 shrink-0 place-items-center rounded-full bg-coral-soft text-brand hover:bg-brand hover:text-white" aria-label="Add feature" data-testid="plan-feature-add">
              <Plus className="size-4" />
            </button>
          </div>
        ) : null}
      </FormField>

      <div className="grid gap-2 sm:grid-cols-2">
        <CheckboxField id="plan-popular" checked={form.popular} onChange={(popular) => set({ popular })} label="Most popular" description="Highlights this plan on the pricing page." />
        <CheckboxField id="plan-active" checked={form.active} onChange={(active) => set({ active })} label="Active" description="Inactive plans can't be bought. Existing access keeps working." />
      </div>
    </FormDialog>
  );
}
