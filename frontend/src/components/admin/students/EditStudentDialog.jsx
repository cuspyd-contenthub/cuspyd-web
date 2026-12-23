import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { normalizePhone } from "@/lib/validation";
import { FormDialog, fieldErrors } from "../FormDialog";
import { FormField, NativeSelect, inputClass } from "../FormField";

const YEARS = [
  { value: "1", label: "1st year" },
  { value: "2", label: "2nd year" },
  { value: "3", label: "3rd year" },
  { value: "4", label: "Final year" },
];

/** Edit a student's name, phone and track. Status changes have their own confirm on the page. */
export function EditStudentDialog({ student, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (open) setLocalErrors({});
    if (open) setForm({ name: student.name, phone: student.piiMasked ? "" : (student.phone ?? ""), track: student.track ?? "bds", bdsYear: String(student.bdsYear ?? "") });
  }, [open, student]);

  const [localErrors, setLocalErrors] = useState({});
  const save = useMutation({
    mutationFn: (phone) =>
      api.patch(`/admin/students/${student.id}`, {
        name: form.name,
        // Roles that see masked contact details only send a phone when they type a new one.
        ...(phone ? { phone } : {}),
        track: form.track,
        bdsYear: form.track === "bds" ? Number(form.bdsYear) || null : null,
      }),
    onSuccess: () => {
      toast.success("Student updated");
      queryClient.invalidateQueries({ queryKey: ["admin", "students"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "student", student.id] });
      onOpenChange(false);
    },
  });
  useEffect(() => {
    if (open) save.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) return null;
  const errs = { ...fieldErrors(save.error), ...localErrors };
  const submit = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Enter the student's name";
    const phone = normalizePhone(form.phone);
    if (!form.phone.trim()) {
      if (!student.piiMasked) e.phone = "Mobile number is required";
    }
    else if (phone.error) e.phone = phone.error;
    if (form.track === "bds" && !form.bdsYear) e.bdsYear = "BDS students need a year";
    setLocalErrors(e);
    if (!Object.keys(e).length) save.mutate(phone.value);
  };
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const trackChanged = form.track !== student.track || (form.track === "bds" && Number(form.bdsYear) !== student.bdsYear);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit student"
      description={student.email}
      onSubmit={submit}
      busy={save.isPending}
      error={save.error && !Object.keys(fieldErrors(save.error)).length ? errorMessage(save.error) : null}
      testId="edit-student-dialog"
    >
      <FormField label="Name" htmlFor="student-name" error={errs.name}>
        <Input id="student-name" className={inputClass} value={form.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={Boolean(errs.name)} data-testid="student-name-input" />
      </FormField>
      <FormField label="Mobile number" htmlFor="student-phone" error={errs.phone}
        hint={student.piiMasked ? "Hidden for your role. Leave blank to keep the current number." : "10-digit Indian mobile, or international with a leading +."}
      >
        <Input id="student-phone" type="tel" inputMode="tel" autoComplete="off" className={inputClass} placeholder={student.piiMasked ? student.phone ?? "" : undefined} value={form.phone} onChange={(e) => set({ phone: e.target.value })} aria-invalid={Boolean(errs.phone)} data-testid="student-phone-input" />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Track" htmlFor="student-track" error={errs.track}>
          <NativeSelect
            id="student-track"
            value={form.track}
            onChange={(track) => set({ track })}
            options={[
              { value: "bds", label: "BDS" },
              { value: "mds", label: "NEET MDS / NExT" },
            ]}
            data-testid="student-track-select"
          />
        </FormField>
        {form.track === "bds" ? (
          <FormField label="BDS year" htmlFor="student-year" error={errs.bdsYear}>
            <NativeSelect
              id="student-year"
              value={form.bdsYear}
              onChange={(bdsYear) => set({ bdsYear })}
              options={[{ value: "", label: "Pick a year" }, ...YEARS]}
              aria-invalid={Boolean(errs.bdsYear)}
              data-testid="student-year-select"
            />
          </FormField>
        ) : null}
      </div>
      {trackChanged ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Changing the track changes which courses this student sees. Existing plans stay as they are.
        </p>
      ) : null}
    </FormDialog>
  );
}
