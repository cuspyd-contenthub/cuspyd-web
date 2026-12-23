import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FormDialog, fieldErrors } from "../FormDialog";
import { FormField, NativeSelect, inputClass } from "../FormField";
import { can } from "../roles";
import { DurationPicker, durationDays } from "./DurationPicker";

const YEARS = [
  { value: "1", label: "1st year" },
  { value: "2", label: "2nd year" },
  { value: "3", label: "3rd year" },
  { value: "4", label: "Final year" },
];

/** Plans to grant: the admin list (incl. inactive) when the role can read it, else the public list. */
export function useGrantablePlans({ enabled = true } = {}) {
  const { user } = useAuth();
  const adminList = can(user, "plans");
  return useQuery({
    enabled,
    queryKey: ["admin", "grantable-plans", adminList],
    queryFn: async () => (adminList ? (await api.get("/admin/plans")).plans : (await api.get("/plans")).plans),
  });
}

/** Give a student free access to a plan for N days (source "admin grant"). */
export function GrantAccessDialog({ student, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const plans = useGrantablePlans();
  const [form, setForm] = useState({ plan: "", days: 30, custom: "", bdsYear: "", note: "" });
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    if (open) {
      setForm({ plan: "", days: 30, custom: "", bdsYear: String(student.bdsYear ?? ""), note: "" });
      setLocalError(null);
    }
  }, [open, student]);
  useEffect(() => {
    if (open && !form.plan && plans.data?.length) setForm((f) => ({ ...f, plan: plans.data.find((p) => p.active !== false)?.slug ?? plans.data[0].slug }));
  }, [open, plans.data, form.plan]);

  const plan = plans.data?.find((p) => p.slug === form.plan);
  const ownYear = plan?.bdsCoverage === "own_year";
  const days = durationDays(form.days, form.custom);

  const grant = useMutation({
    mutationFn: () =>
      api.post(`/admin/students/${student.id}/grants`, {
        plan: form.plan,
        days,
        bdsYear: ownYear ? Number(form.bdsYear) || null : null,
        note: form.note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(`Granted ${plan?.name} for ${days} days`);
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      onOpenChange(false);
    },
  });
  useEffect(() => {
    if (open) grant.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const errs = fieldErrors(grant.error);

  const submit = () => {
    setLocalError(null);
    if (!form.plan) return setLocalError("Pick a plan.");
    if (!Number.isInteger(days) || days < 1 || days > 3650) return setLocalError("Duration must be between 1 and 3650 days.");
    if (ownYear && !form.bdsYear) return setLocalError("Pick which BDS year this grant covers.");
    grant.mutate();
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Grant access"
      description={`Unlock a plan for ${student.name} without payment. It starts now and is recorded in the audit log.`}
      onSubmit={submit}
      submitLabel="Grant access"
      busy={grant.isPending}
      error={localError ?? (grant.error && !Object.keys(errs).length ? errorMessage(grant.error) : null)}
      testId="grant-dialog"
    >
      <FormField label="Plan" htmlFor="grant-plan" error={errs.plan}>
        {plans.isLoading ? (
          <div className="h-9 animate-pulse rounded-lg bg-slate-100" />
        ) : (
          <NativeSelect
            id="grant-plan"
            value={form.plan}
            onChange={(p) => setForm((f) => ({ ...f, plan: p }))}
            options={(plans.data ?? []).map((p) => ({ value: p.slug, label: p.active === false ? `${p.name} (inactive)` : p.name }))}
            data-testid="grant-plan-select"
          />
        )}
      </FormField>

      <FormField label="Duration" error={errs.days}>
        <DurationPicker days={form.days} custom={form.custom} onChange={(d) => setForm((f) => ({ ...f, ...d }))} />
      </FormField>

      {ownYear ? (
        <FormField label="BDS year covered" htmlFor="grant-year" hint="This plan covers one BDS year. Defaults to the student's year." error={errs.bdsYear}>
          <NativeSelect
            id="grant-year"
            value={form.bdsYear}
            onChange={(bdsYear) => setForm((f) => ({ ...f, bdsYear }))}
            options={[{ value: "", label: "Pick a year" }, ...YEARS]}
            data-testid="grant-year-select"
          />
        </FormField>
      ) : null}

      <FormField label="Note (optional)" htmlFor="grant-note" hint="Why access was granted, e.g. a scholarship or a payment made offline." error={errs.note}>
        <Input id="grant-note" className={inputClass} maxLength={300} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} data-testid="grant-note-input" />
      </FormField>
    </FormDialog>
  );
}
