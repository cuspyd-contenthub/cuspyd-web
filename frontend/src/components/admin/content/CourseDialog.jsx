import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { BDS_YEARS, FieldError, PrimaryButton, SecondaryButton, SwitchRow, Textarea, slugify } from "./shared";

const blank = { title: "", slug: "", description: "", track: "bds", bdsYear: 1, published: false };

/** Create (course = null) or edit a course. Mount with a `key` so the form resets per course. */
export function CourseDialog({ open, onOpenChange, course }) {
  const queryClient = useQueryClient();
  const editing = Boolean(course);
  const [form, setForm] = useState(() =>
    course
      ? { title: course.title, slug: course.slug, description: course.description ?? "", track: course.track, bdsYear: course.bdsYear ?? 1, published: course.published }
      : blank,
  );
  // Keep auto-generating the slug from the title until the admin edits it by hand.
  const [slugTouched, setSlugTouched] = useState(editing);
  const [errors, setErrors] = useState({});

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, bdsYear: form.track === "bds" ? Number(form.bdsYear) : null };
      return editing ? api.patch(`/admin/content/courses/${course.id}`, body) : api.post("/admin/content/courses", body);
    },
    onSuccess: () => {
      toast.success(editing ? "Course saved" : "Course created");
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.body.fields) {
        setErrors(Object.fromEntries(Object.entries(err.body.fields).map(([k, v]) => [k, v[0]])));
      } else if (err instanceof ApiError && err.status === 409) {
        setErrors({ slug: err.message });
      } else {
        setErrors({ form: errorMessage(err) });
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl p-6 sm:max-w-lg" data-testid="course-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl font-semibold text-ink">{editing ? "Edit course" : "New course"}</DialogTitle>
          <DialogDescription className="text-slate-600">
            Students only see published courses for their own track and year.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const next = {};
            if (!form.title.trim()) next.title = "Title is required";
            if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) next.slug = "Use lowercase letters, numbers and dashes";
            setErrors(next);
            if (!Object.keys(next).length) save.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="course-title">Title</Label>
            <Input
              id="course-title"
              value={form.title}
              autoFocus
              className="h-9 rounded-lg"
              aria-invalid={Boolean(errors.title)}
              onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
              data-testid="course-title-input"
            />
            <FieldError>{errors.title}</FieldError>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="course-slug">URL slug</Label>
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 pl-3 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
              <span className="font-mono text-xs text-slate-400">/courses/</span>
              <input
                id="course-slug"
                value={form.slug}
                className="h-9 min-w-0 flex-1 rounded-r-lg bg-white px-2 font-mono text-sm outline-none"
                aria-invalid={Boolean(errors.slug)}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") });
                }}
                data-testid="course-slug-input"
              />
            </div>
            <FieldError>{errors.slug}</FieldError>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="course-description">Description</Label>
            <Textarea
              id="course-description"
              rows={3}
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              data-testid="course-description-input"
            />
            <FieldError>{errors.description}</FieldError>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Track</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "bds", label: "BDS", hint: "Year-wise course" },
                { value: "mds", label: "MDS", hint: "NEET MDS / NExT" },
              ].map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={form.track === t.value}
                  onClick={() => set({ track: t.value })}
                  className={cn(
                    "rounded-2xl border-2 px-4 py-3 text-left transition",
                    form.track === t.value ? "border-brand bg-coral-soft" : "border-slate-200 hover:border-brand/50",
                  )}
                  data-testid={`course-track-${t.value}`}
                >
                  <span className="block font-heading font-semibold text-ink">{t.label}</span>
                  <span className="text-xs text-slate-500">{t.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
          {form.track === "bds" ? (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">BDS year</legend>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4].map((y) => (
                  <button
                    key={y}
                    type="button"
                    aria-pressed={Number(form.bdsYear) === y}
                    onClick={() => set({ bdsYear: y })}
                    className={cn(
                      "rounded-full border-2 px-4 py-1.5 text-sm font-bold transition",
                      Number(form.bdsYear) === y ? "border-brand bg-brand text-white" : "border-slate-200 text-slate-600 hover:border-brand hover:text-brand",
                    )}
                    data-testid={`course-year-${y}`}
                  >
                    {BDS_YEARS[y]}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}
          <SwitchRow
            title="Published"
            description="Drafts are hidden from students."
            checked={form.published}
            onChange={(v) => set({ published: v })}
            testid="course-published-switch"
          />
          <FieldError>{errors.form}</FieldError>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <SecondaryButton type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" busy={save.isPending} disabled={save.isPending} data-testid="course-save">
              {editing ? "Save course" : "Create course"}
            </PrimaryButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
