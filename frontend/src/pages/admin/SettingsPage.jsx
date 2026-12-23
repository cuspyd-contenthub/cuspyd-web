import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Gift, ListChecks, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Card } from "@/components/admin/Card";
import { fieldErrors } from "@/components/admin/FormDialog";
import { FormField, inputClass } from "@/components/admin/FormField";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState, Spinner } from "@/components/admin/QueryState";
import { btn } from "@/components/admin/buttons";
import { can } from "@/components/admin/roles";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const editable = can(user, "editSettings");
  const query = useQuery({ queryKey: ["admin", "settings"], queryFn: async () => (await api.get("/admin/settings")).settings });
  const [limit, setLimit] = useState("");
  useEffect(() => {
    if (query.data) setLimit(String(query.data.freeDailyMcqLimit));
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => api.put("/admin/settings", { freeDailyMcqLimit: Number(limit) }),
    onSuccess: ({ settings }) => {
      queryClient.setQueryData(["admin", "settings"], settings);
      toast.success("Settings saved");
    },
  });

  if (query.isLoading) return <Spinner />;
  if (query.error) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const n = Number(limit);
  const invalid = limit === "" || !Number.isInteger(n) || n < 0 || n > 1000;
  const dirty = String(query.data.freeDailyMcqLimit) !== limit;
  const err = fieldErrors(save.error).freeDailyMcqLimit ?? (save.error ? errorMessage(save.error) : null);

  return (
    <div data-testid="admin-settings">
      <PageHeader title="Settings" description="Platform-wide rules for the free tier." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Free tier" description="What students get before they pay." className="lg:col-span-2">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!invalid && dirty) save.mutate();
            }}
          >
            <FormField
              label="Free MCQs per day"
              htmlFor="settings-mcq-limit"
              error={invalid ? "Enter a whole number from 0 to 1000." : err}
              hint="How many practice questions a student without a plan can answer each day. 0 turns free MCQ practice off."
            >
              <div className="flex items-center gap-3">
                <Input
                  id="settings-mcq-limit"
                  type="number"
                  min={0}
                  max={1000}
                  className={cn(inputClass, "w-32 tabular-nums")}
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  disabled={!editable}
                  aria-invalid={invalid}
                  data-testid="settings-mcq-limit"
                />
                <span className="text-sm text-slate-500">questions / day</span>
              </div>
            </FormField>
            {editable ? (
              <div className="flex gap-2">
                <button type="submit" className={btn.primary} disabled={invalid || !dirty || save.isPending} data-testid="settings-save">
                  {save.isPending ? <LoaderCircle className="animate-spin" /> : null} Save
                </button>
                {dirty ? (
                  <button type="button" className={btn.secondary} onClick={() => setLimit(String(query.data.freeDailyMcqLimit))} data-testid="settings-reset">
                    Discard
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Only admins and owners can change settings.</p>
            )}
          </form>
        </Card>

        <Card title="How the free tier works">
          <ul className="flex flex-col gap-4 text-sm text-slate-600">
            <li className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-coral-soft text-brand">
                <Gift className="size-4" />
              </span>
              <span>Every student can open the lessons in their track that are marked <strong className="text-ink">free</strong>.</span>
            </li>
            <li className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-coral-soft text-brand">
                <BookOpen className="size-4" />
              </span>
              <span>
                Free lessons are chosen per lesson in{" "}
                {can(user, "content") ? (
                  <Link to="/admin/content" className="font-bold text-brand hover:underline" data-testid="settings-content-link">
                    Content
                  </Link>
                ) : (
                  <strong className="text-ink">Content</strong>
                )}
                , not here.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-coral-soft text-brand">
                <ListChecks className="size-4" />
              </span>
              <span>On top of that, free students can answer up to this many MCQs a day. Paid students have no limit.</span>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
