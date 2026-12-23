import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, LoaderCircle, RotateCcw, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useBlocker, useParams } from "react-router";
import { toast } from "sonner";
import { btn } from "@/components/admin/buttons";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState } from "@/components/admin/QueryState";
import { Chip } from "@/components/admin/StatusBadge";
import { surface } from "@/components/admin/styles";
import { SECTION_ANCHORS, loadDefaults } from "@/components/admin/website/defaults";
import { SectionForm } from "@/components/admin/website/SectionForm";
import { ApiError, api, errorMessage } from "@/lib/api";
import { mergeSection } from "@/lib/site";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const KEY = ["admin", "website", "sections"];

/** Drop UI-only noise before saving: empty strings stay (they mean "use default"), undefined goes. */
const clean = (v) => JSON.parse(JSON.stringify(v ?? {}));

export function SectionEditorPage() {
  const { key } = useParams();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => api.get("/admin/website/sections") });
  const defaults = useQuery({ queryKey: ["website-defaults", key], queryFn: () => loadDefaults(key), staleTime: Infinity });
  const section = query.data?.sections.find((s) => s.key === key);
  const saved = query.data?.saved?.[key];

  const [draft, setDraft] = useState(null);
  const [baseline, setBaseline] = useState(null);
  const [errors, setErrors] = useState({});
  const [resetOpen, setResetOpen] = useState(false);

  // Start from what the website shows now: defaults with saved content on top.
  useEffect(() => {
    if (!section || !defaults.data || draft) return;
    const initial = clean(mergeSection(defaults.data, saved?.value));
    setDraft(initial);
    setBaseline(JSON.stringify(initial));
  }, [section, defaults.data, saved, draft]);

  const dirty = draft && JSON.stringify(clean(draft)) !== baseline;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => Boolean(dirty) && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("You have unsaved changes. Leave without saving?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: KEY });
    queryClient.invalidateQueries({ queryKey: ["site"] });
  };
  const save = useMutation({
    mutationFn: () => api.put(`/admin/website/sections/${key}`, clean(draft)),
    onSuccess: () => {
      setBaseline(JSON.stringify(clean(draft)));
      setErrors({});
      toast.success("Saved — the website is updated");
      refresh();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.body.fields) {
        setErrors(err.body.fields);
        toast.error("Some fields need fixing");
      } else toast.error(errorMessage(err));
    },
  });
  const reset = useMutation({
    mutationFn: () => api.del(`/admin/website/sections/${key}`),
    onSuccess: () => {
      const initial = clean(defaults.data);
      setDraft(initial);
      setBaseline(JSON.stringify(initial));
      setResetOpen(false);
      toast.success("Back to the built-in content");
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (query.data && !section) return <ErrorState error={new ApiError(404, { error: "This section doesn't exist." })} />;

  return (
    <div data-testid="website-section-editor">
      <PageHeader
        crumbs={[{ label: "Website" }, { label: "Content", to: "/admin/website/content" }, { label: section?.label ?? "…" }]}
        title={section?.label ?? "Loading…"}
        description={section?.description}
        meta={
          saved ? (
            <span className="text-xs text-slate-500">
              <Chip tone="green" dot>
                Customised
              </Chip>{" "}
              {saved.updatedBy ? `by ${saved.updatedBy} · ` : ""}
              {formatDateTime(saved.updatedAt)}
            </span>
          ) : section ? (
            <Chip tone="gray">Built-in content</Chip>
          ) : null
        }
        actions={
          <>
            <a href={SECTION_ANCHORS[key] ?? "/"} target="_blank" rel="noreferrer" className={btn.secondary}>
              <ExternalLink /> View on website
            </a>
            {saved ? (
              <button type="button" className={btn.secondary} onClick={() => setResetOpen(true)} data-testid="section-reset">
                <RotateCcw /> Reset to default
              </button>
            ) : null}
            <button type="button" className={btn.primary} disabled={!dirty || save.isPending} onClick={() => save.mutate()} data-testid="section-save">
              {save.isPending ? <LoaderCircle className="animate-spin" /> : <Save />} Save
            </button>
          </>
        }
      />

      {!draft || !section ? (
        <div className="h-96 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <div className={cn(surface, "max-w-3xl p-5 sm:p-6")}>
          <SectionForm fields={section.fields} value={draft} onChange={setDraft} icons={query.data.icons} errors={errors} />
        </div>
      )}

      {dirty ? (
        <div className="sticky bottom-4 z-20 mt-6 flex max-w-3xl items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-xl">
          <span>You have unsaved changes.</span>
          <span className="flex gap-2">
            <button type="button" className={cn(btn.ghost, "text-white hover:bg-white/10 hover:text-white")} onClick={() => setDraft(JSON.parse(baseline))}>
              Discard
            </button>
            <button type="button" className={cn(btn.primary, "h-8")} disabled={save.isPending} onClick={() => save.mutate()}>
              Save
            </button>
          </span>
        </div>
      ) : null}

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset to the built-in content?"
        description="Your changes to this section are removed and the website goes back to its original text and images."
        confirmLabel="Reset"
        danger
        onConfirm={() => reset.mutate()}
      />
    </div>
  );
}
