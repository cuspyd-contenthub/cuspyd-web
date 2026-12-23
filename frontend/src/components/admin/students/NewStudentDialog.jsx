import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { normalizePhone, validateEmail, validateName } from "@/lib/validation";
import { ToggleChips } from "../filters/ToggleChips";
import { FormDialog, fieldErrors } from "../FormDialog";
import { CheckboxField, FormField, NativeSelect, inputClass } from "../FormField";
import { can } from "../roles";
import { DurationPicker, durationDays } from "./DurationPicker";
import { useGrantablePlans } from "./GrantAccessDialog";

const TRACKS = [
  { value: "bds", label: "BDS" },
  { value: "mds", label: "NEET MDS / NExT" },
];
const YEARS = [
  { value: "1", label: "1st year" },
  { value: "2", label: "2nd year" },
  { value: "3", label: "3rd year" },
  { value: "4", label: "Final year" },
];
const EMPTY = { name: "", email: "", phone: "", track: "bds", bdsYear: "", givePlan: false, plan: "", days: 30, custom: "", grantYear: "", note: "", sendWelcome: true };

/** Create a student profile (walk-in, offline payment…), optionally with a plan. They log in with an email code. */
export function NewStudentDialog({ open, onOpenChange }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canGrant = can(user, "students.grant");
  const plans = useGrantablePlans({ enabled: canGrant });
  const [form, setForm] = useState(EMPTY);
  const [localErrors, setLocalErrors] = useState({});
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setLocalErrors({});
    }
  }, [open]);
  useEffect(() => {
    if (form.givePlan && !form.plan && plans.data?.length) set({ plan: plans.data.find((p) => p.active !== false)?.slug ?? plans.data[0].slug });
  }, [form.givePlan, form.plan, plans.data]);

  const plan = plans.data?.find((p) => p.slug === form.plan);
  const ownYear = plan?.bdsCoverage === "own_year";
  const days = durationDays(form.days, form.custom);

  const create = useMutation({
    mutationFn: (body) => api.post("/admin/students", body),
    onSuccess: ({ student }) => {
      toast.success(`${student.name} added`, {
        description: [form.givePlan && plan ? `${plan.name} for ${days} days.` : null, form.sendWelcome ? "Welcome email sent." : null].filter(Boolean).join(" ") || undefined,
      });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      onOpenChange(false);
      navigate(`/admin/students/${student.id}`);
    },
  });
  useEffect(() => {
    if (open) create.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const serverErrs = fieldErrors(create.error);
  const errs = { ...serverErrs, ...localErrors };
  // Errors the fields don't show (e.g. "grant" or a plain 400) go in the banner.
  const shown = ["name", "email", "phone", "track", "bdsYear"];
  const bannerError = create.error && !Object.keys(serverErrs).some((k) => shown.includes(k)) ? errorMessage(create.error) : null;

  const submit = () => {
    const e = {};
    const nameErr = validateName(form.name);
    if (nameErr) e.name = nameErr.replace("your full name", "the student's full name");
    const emailErr = validateEmail(form.email);
    if (emailErr) e.email = emailErr === "Enter your email address" ? "Enter the student's email" : emailErr;
    const phone = normalizePhone(form.phone);
    if (!form.phone.trim()) e.phone = "Enter the student's mobile number";
    else if (phone.error) e.phone = phone.error;
    if (form.track === "bds" && !form.bdsYear) e.bdsYear = "Pick the BDS year";
    if (form.givePlan) {
      if (!form.plan) e.plan = "Pick a plan";
      if (!Number.isInteger(days) || days < 1 || days > 3650) e.days = "Duration must be between 1 and 3650 days";
      if (ownYear && form.track === "mds" && !form.grantYear) e.grantYear = "Pick which BDS year this plan covers";
    }
    setLocalErrors(e);
    if (Object.keys(e).length) return;
    create.mutate({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: phone.value,
      track: form.track,
      bdsYear: form.track === "bds" ? Number(form.bdsYear) : null,
      sendWelcome: form.sendWelcome,
      grant:
        canGrant && form.givePlan
          ? {
              plan: form.plan,
              days,
              bdsYear: ownYear ? Number(form.track === "bds" ? form.bdsYear : form.grantYear) : null,
              note: form.note.trim() || undefined,
            }
          : undefined,
    });
  };

  // Clear a field's error as soon as it's edited.
  const edit = (patch) => {
    set(patch);
    setLocalErrors((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(patch)) delete next[k];
      return next;
    });
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="New student"
      description="Create a profile for a walk-in or offline enrolment. They log in with a code sent to their email."
      onSubmit={submit}
      submitLabel="Create student"
      busy={create.isPending}
      error={bannerError}
      testId="new-student-dialog"
    >
      <FormField label="Full name" htmlFor="new-student-name" error={errs.name}>
        <Input id="new-student-name" autoComplete="off" className={inputClass} value={form.name} onChange={(e) => edit({ name: e.target.value })} aria-invalid={Boolean(errs.name)} data-testid="new-student-name" />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Email" htmlFor="new-student-email" error={errs.email}>
          <Input id="new-student-email" type="email" autoComplete="off" className={inputClass} value={form.email} onChange={(e) => edit({ email: e.target.value })} aria-invalid={Boolean(errs.email)} data-testid="new-student-email" />
        </FormField>
        <FormField label="Mobile number" htmlFor="new-student-phone" error={errs.phone} hint="10 digits, or + and country code.">
          <Input id="new-student-phone" type="tel" inputMode="tel" autoComplete="off" className={inputClass} value={form.phone} onChange={(e) => edit({ phone: e.target.value })} aria-invalid={Boolean(errs.phone)} data-testid="new-student-phone" />
        </FormField>
      </div>
      <FormField label="Preparing for" error={errs.track}>
        <ToggleChips label="Track" options={TRACKS} value={form.track} onChange={(track) => track && edit({ track, bdsYear: track === "mds" ? "" : form.bdsYear })} testId="new-student-track" />
      </FormField>
      {form.track === "bds" ? (
        <FormField label="BDS year" error={errs.bdsYear}>
          <ToggleChips label="BDS year" options={YEARS} value={form.bdsYear} onChange={(bdsYear) => edit({ bdsYear })} testId="new-student-year" />
        </FormField>
      ) : null}

      {canGrant ? (
        <div className="flex flex-col gap-3">
          <CheckboxField id="new-student-give-plan" checked={form.givePlan} onChange={(givePlan) => set({ givePlan })} label="Give a plan now" description="Unlock a plan without payment, e.g. paid offline. Recorded in the audit log." />
          {form.givePlan ? (
            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4" data-testid="new-student-plan-section">
              <FormField label="Plan" htmlFor="new-student-plan" error={errs.plan}>
                {plans.isLoading ? (
                  <div className="h-9 animate-pulse rounded-lg bg-slate-100" />
                ) : (
                  <NativeSelect
                    id="new-student-plan"
                    value={form.plan}
                    onChange={(p) => edit({ plan: p })}
                    options={(plans.data ?? []).map((p) => ({ value: p.slug, label: p.active === false ? `${p.name} (inactive)` : p.name }))}
                    data-testid="new-student-plan"
                  />
                )}
              </FormField>
              <FormField label="Duration" error={errs.days}>
                <DurationPicker days={form.days} custom={form.custom} onChange={(d) => edit(d)} testId="new-student-days" />
              </FormField>
              {ownYear ? (
                form.track === "bds" ? (
                  <p className="text-xs text-slate-500">This plan covers one BDS year: {form.bdsYear ? YEARS[Number(form.bdsYear) - 1].label : "the year picked above"}.</p>
                ) : (
                  <FormField label="BDS year covered" htmlFor="new-student-grant-year" error={errs.grantYear}>
                    <NativeSelect id="new-student-grant-year" value={form.grantYear} onChange={(grantYear) => edit({ grantYear })} options={[{ value: "", label: "Pick a year" }, ...YEARS]} />
                  </FormField>
                )
              ) : null}
              <FormField label="Note (optional)" htmlFor="new-student-note" hint="e.g. Paid in cash at the centre, receipt #123.">
                <Input id="new-student-note" className={inputClass} maxLength={300} value={form.note} onChange={(e) => set({ note: e.target.value })} data-testid="new-student-note" />
              </FormField>
            </div>
          ) : null}
        </div>
      ) : null}

      <CheckboxField id="new-student-welcome" checked={form.sendWelcome} onChange={(sendWelcome) => set({ sendWelcome })} label="Send welcome email" description="With a link to log in. They'll get a login code by email." />
    </FormDialog>
  );
}
