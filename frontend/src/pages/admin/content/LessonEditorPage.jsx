import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { FlashcardsEditor } from "@/components/admin/content/FlashcardsEditor";
import { FileSummary, PdfDropzone, PdfPreview, usePdfPreview } from "@/components/admin/content/PdfUpload";
import { QuestionsEditor } from "@/components/admin/content/QuestionsEditor";
import { VideoEditor } from "@/components/admin/content/VideoEditor";
import {
  Card,
  Chip,
  ErrorState,
  FieldError,
  NativeSelect,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  Skeleton,
  SwitchRow,
  Textarea,
  TypeIcon,
  lessonType,
  useConfirm,
} from "@/components/admin/content/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

const UNSAVED = "You have unsaved changes. Leave without saving?";

export function LessonEditorPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ["admin-content", "lesson", Number(id)],
    queryFn: () => api.get(`/admin/content/lessons/${id}`),
    // The editor keeps its own draft; don't refetch underneath it.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  if (query.isLoading) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  return <LessonEditor key={id} initial={query.data} />;
}

const itemsFrom = (body) => (body.questions ?? body.cards ?? []).map((row) => ({ ...row, _key: `id-${row.id}` }));

function toDraft({ lesson }, items) {
  const data = { ...lesson.data };
  if (lesson.type === "test") {
    data.durationMin = String(data.durationMin ?? 30);
    data.negativeMarks = String(data.negativeMarks ?? 0);
  }
  if (lesson.type === "video") data.provider ??= "url";
  return {
    title: lesson.title,
    summary: lesson.summary ?? "",
    isFree: lesson.isFree,
    published: lesson.published,
    chapterId: lesson.chapterId,
    data,
    items,
  };
}

/** Comparable snapshot: only what the API stores. */
const lessonPart = (d) => JSON.stringify({ title: d.title, summary: d.summary, isFree: d.isFree, published: d.published, chapterId: d.chapterId, data: d.data });
const itemsPart = (type, items) =>
  JSON.stringify(
    items.map((x) =>
      type === "flashcards"
        ? { id: x.id, front: x.front, backTitle: x.backTitle, backPoints: x.backPoints }
        : { id: x.id, stem: x.stem, options: x.options, answerIndex: x.answerIndex, explanation: x.explanation ?? "" },
    ),
  );

function dataForApi(type, data) {
  if (type === "test") return { durationMin: Number(data.durationMin), negativeMarks: Number(data.negativeMarks) };
  if (type === "video") return { provider: data.provider, url: data.url, durationSec: data.durationSec ?? null };
  if (type === "notes") return { fileId: data.fileId, pages: data.pages ? Number(data.pages) : null };
  return {};
}

function LessonEditor({ initial }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirm, confirmDialog] = useConfirm();
  const { lesson, course, subject, chapter } = initial;
  const type = lesson.type;
  const hasItems = type === "mcq_set" || type === "test" || type === "flashcards";

  const [baseline, setBaseline] = useState(() => toDraft(initial, itemsFrom(initial)));
  const [draft, setDraft] = useState(baseline);
  const [file, setFile] = useState(initial.file ?? null);
  const [savedFile, setSavedFile] = useState(initial.file ?? null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [itemErrors, setItemErrors] = useState({});
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setData = (patch) => setDraft((d) => ({ ...d, data: { ...d.data, ...patch } }));

  const lessonDirty = lessonPart(draft) !== lessonPart(baseline);
  const itemsDirty = hasItems && itemsPart(type, draft.items) !== itemsPart(type, baseline.items);
  const dirty = lessonDirty || itemsDirty;

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Any in-app navigation (sidebar, breadcrumb, back button) asks before dropping unsaved edits.
  const leavingAfterDelete = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leavingAfterDelete.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm(UNSAVED)) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  /** Kept for the page's links; the blocker above now does the asking. */
  const guard = () => {};

  const tree = useQuery({
    queryKey: ["admin-content", "tree", course.id],
    queryFn: () => api.get(`/admin/content/courses/${course.id}/tree`),
  });
  const chapterOptions = tree.data?.subjects ?? [{ ...subject, chapters: [chapter] }];
  const currentChapter = chapterOptions.flatMap((s) => s.chapters.map((c) => ({ ...c, subjectTitle: s.title }))).find((c) => c.id === draft.chapterId);

  const save = useMutation({
    mutationFn: async () => {
      setFieldErrors({});
      setItemErrors({});
      let next = baseline;
      if (lessonDirty) {
        const body = {
          title: draft.title,
          summary: draft.summary,
          isFree: draft.isFree,
          published: draft.published,
          chapterId: draft.chapterId,
          ...(type === "mcq_set" || type === "flashcards" ? {} : { data: dataForApi(type, draft.data) }),
        };
        try {
          const res = await api.patch(`/admin/content/lessons/${lesson.id}`, body);
          next = { ...toDraft({ lesson: res.lesson }, next.items) };
          setBaseline(next);
        } catch (err) {
          if (err instanceof ApiError && err.body.fields) setFieldErrors(err.body.fields);
          throw err;
        }
      }
      if (itemsDirty) {
        const path = type === "flashcards" ? "flashcards" : "questions";
        const list = draft.items.map((x) => {
          const base = x.id ? { id: x.id } : {};
          return type === "flashcards"
            ? { ...base, front: x.front, backTitle: x.backTitle, backPoints: x.backPoints.map((p) => p.trim()).filter(Boolean) }
            : { ...base, stem: x.stem, options: x.options, answerIndex: x.answerIndex, explanation: x.explanation ?? "" };
        });
        try {
          const res = await api.put(`/admin/content/lessons/${lesson.id}/${path}`, list);
          const items = (res.questions ?? res.cards).map((row) => ({ ...row, _key: `id-${row.id}` }));
          next = { ...next, items };
          setBaseline(next);
        } catch (err) {
          if (err instanceof ApiError && err.body.fields) setItemErrors(err.body.fields);
          throw err;
        }
      }
      return next;
    },
    onSuccess: (next) => {
      setDraft(next);
      setSavedFile(file);
      queryClient.invalidateQueries({ queryKey: ["admin-content", "tree"] });
      queryClient.invalidateQueries({ queryKey: ["admin-content", "courses"] });
      toast.success("Lesson saved");
    },
    onError: (err) => {
      const n = err instanceof ApiError && err.body.fields ? Object.keys(err.body.fields).length : 0;
      toast.error(n && hasItems && itemsDirty && !lessonDirty ? `${n} ${n === 1 ? "item needs" : "items need"} fixing — see the highlighted cards` : errorMessage(err));
    },
  });

  const remove = useMutation({
    mutationFn: () => api.del(`/admin/content/lessons/${lesson.id}`),
    onSuccess: () => {
      leavingAfterDelete.current = true;
      navigate(`/admin/content/courses/${course.id}`);
      queryClient.removeQueries({ queryKey: ["admin-content", "lesson", lesson.id] });
      queryClient.invalidateQueries({ queryKey: ["admin-content", "tree"] });
      queryClient.invalidateQueries({ queryKey: ["admin-content", "courses"] });
      toast.success("Lesson deleted");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const fieldError = (name) => fieldErrors[name]?.[0];
  const t = lessonType(type);
  const courseUrl = `/admin/content/courses/${course.id}`;

  return (
    <div data-testid="lesson-editor" className="pb-24">
      <PageHeader
        crumbs={[
          { label: "Content", to: "/admin/content", onClick: guard },
          { label: course.title, to: courseUrl, onClick: guard },
          { label: draft.title || "Lesson" },
        ]}
        title={
          <span className="flex items-center gap-3">
            <TypeIcon type={type} className="size-10" />
            <span className="min-w-0 break-words">{baseline.title}</span>
          </span>
        }
        actions={
          <>
            <a
              href={`/app/lessons/${lesson.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:border-brand hover:text-brand"
              data-testid="preview-as-student"
            >
              <ExternalLink className="size-4" /> Preview as student
            </a>
            <PrimaryButton onClick={() => save.mutate()} disabled={!dirty || save.isPending} busy={save.isPending} data-testid="lesson-save">
              {save.isPending ? null : <Save className="size-4" />} Save
            </PrimaryButton>
          </>
        }
      >
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Chip tone="brand">{t.label}</Chip>
          {baseline.isFree ? <Chip tone="green">Free</Chip> : null}
          {baseline.published ? <Chip tone="green">Published</Chip> : <Chip tone="amber">Draft</Chip>}
          {currentChapter ? (
            <span className="text-xs text-slate-500">
              {currentChapter.subjectTitle} › {currentChapter.title}
            </span>
          ) : null}
        </div>
      </PageHeader>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card className="flex flex-col gap-4 p-5 shadow-none sm:p-6">
            <div className="flex flex-col gap-2">
              <Label htmlFor="lesson-title">Title</Label>
              <Input
                id="lesson-title"
                value={draft.title}
                className="h-9 rounded-lg"
                aria-invalid={Boolean(fieldError("title"))}
                onChange={(e) => set({ title: e.target.value })}
                data-testid="lesson-title"
              />
              <FieldError>{fieldError("title")}</FieldError>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="lesson-summary">Summary</Label>
              <Textarea
                id="lesson-summary"
                rows={2}
                value={draft.summary}
                placeholder="One or two lines students see under the title"
                onChange={(e) => set({ summary: e.target.value })}
                data-testid="lesson-summary"
              />
              <FieldError>{fieldError("summary")}</FieldError>
            </div>
          </Card>

          <Card className="p-5 shadow-none sm:p-6">
            <h2 className="mb-4 font-heading text-lg font-semibold tracking-tight text-ink">
              {type === "video" ? "Video" : type === "notes" ? "PDF notes" : type === "flashcards" ? "Cards" : type === "test" ? "Test" : "Questions"}
            </h2>
            {type === "video" ? (
              <VideoEditor data={draft.data} onChange={(data) => set({ data })} errors={{ url: fieldError("url"), durationSec: fieldError("durationSec") }} />
            ) : null}
            {type === "notes" ? (
              <NotesEditor
                data={draft.data}
                file={file}
                errors={{ fileId: fieldError("fileId"), pages: fieldError("pages") }}
                onFile={(f) => {
                  setFile(f);
                  setData({ fileId: f.id });
                }}
                onPages={(pages) => setData({ pages })}
              />
            ) : null}
            {type === "test" ? (
              <div className="mb-6 grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="test-duration">Duration (minutes)</Label>
                  <Input
                    id="test-duration"
                    type="number"
                    min={1}
                    max={300}
                    value={draft.data.durationMin}
                    className="h-9 rounded-lg tabular-nums"
                    aria-invalid={Boolean(fieldError("durationMin"))}
                    onChange={(e) => setData({ durationMin: e.target.value })}
                    data-testid="test-duration"
                  />
                  <FieldError>{fieldError("durationMin")}</FieldError>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="test-negative">Negative marks per wrong answer</Label>
                  <Input
                    id="test-negative"
                    type="number"
                    min={0}
                    max={1}
                    step={0.25}
                    value={draft.data.negativeMarks}
                    className="h-9 rounded-lg tabular-nums"
                    aria-invalid={Boolean(fieldError("negativeMarks"))}
                    onChange={(e) => setData({ negativeMarks: e.target.value })}
                    data-testid="test-negative"
                  />
                  <FieldError>{fieldError("negativeMarks") ?? null}</FieldError>
                  <p className="text-xs text-slate-500">Each correct answer scores 1. Use 0 for no negative marking, 0.25 for NEET-style.</p>
                </div>
              </div>
            ) : null}
            {type === "mcq_set" || type === "test" ? (
              <QuestionsEditor questions={draft.items} onChange={(items) => set({ items })} errors={itemErrors} />
            ) : null}
            {type === "flashcards" ? <FlashcardsEditor cards={draft.items} onChange={(items) => set({ items })} errors={itemErrors} /> : null}
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
          <SwitchRow
            title="Free lesson"
            description="Free lessons are open to every student on this track without a plan."
            checked={draft.isFree}
            onChange={(v) => set({ isFree: v })}
            testid="lesson-free"
          />
          <SwitchRow
            title="Published"
            description="Drafts are hidden from students."
            checked={draft.published}
            onChange={(v) => set({ published: v })}
            testid="lesson-published"
          />
          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-4">
            <Label htmlFor="lesson-chapter" className="font-bold text-ink">
              Chapter
            </Label>
            <NativeSelect
              id="lesson-chapter"
              value={draft.chapterId}
              onChange={(e) => set({ chapterId: Number(e.target.value) })}
              data-testid="lesson-chapter"
            >
              {chapterOptions.map((s) => (
                <optgroup key={s.id} label={s.title}>
                  {s.chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
            <p className="text-xs text-slate-500">Moving a lesson puts it at the end of the new chapter.</p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
            <p className="text-sm font-bold text-rose-700">Delete lesson</p>
            <p className="mt-1 text-xs text-rose-700/80">Removes the lesson and every student's progress and attempts for it.</p>
            <SecondaryButton
              className="mt-3 h-9 border-rose-200 text-rose-600 hover:border-rose-500 hover:text-rose-700"
              disabled={remove.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: `Delete “${baseline.title}”?`,
                  description: "This also deletes all student progress and attempts for this lesson. It can't be undone.",
                  confirmLabel: "Delete lesson",
                  danger: true,
                });
                if (ok) remove.mutate();
              }}
              data-testid="lesson-delete"
            >
              <Trash2 className="size-4" /> Delete
            </SecondaryButton>
          </div>
        </aside>
      </div>

      <div
        className={cn(
          "fixed inset-x-0 bottom-4 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-xl items-center justify-between gap-3 rounded-full bg-navy py-2 pr-2 pl-5 text-sm text-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all",
          dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
        )}
        aria-hidden={!dirty}
        data-testid="unsaved-bar"
      >
        <span className="font-semibold">Unsaved changes</span>
        <span className="flex gap-2">
          <button
            type="button"
            tabIndex={dirty ? 0 : -1}
            className="rounded-full px-3 py-2 text-xs font-bold text-aqua hover:bg-white/10"
            onClick={() => {
              setDraft(baseline);
              setFile(savedFile);
              setFieldErrors({});
              setItemErrors({});
            }}
            data-testid="lesson-discard"
          >
            Discard
          </button>
          <PrimaryButton tabIndex={dirty ? 0 : -1} className="h-9 bg-white text-brand hover:bg-aqua" onClick={() => save.mutate()} disabled={save.isPending} busy={save.isPending}>
            Save
          </PrimaryButton>
        </span>
      </div>

      <div className="mt-6">
        <Link to={courseUrl} onClick={guard} className="text-sm font-bold text-brand hover:underline" data-testid="back-to-course">
          ← Back to {course.title}
        </Link>
      </div>
      {confirmDialog}
    </div>
  );
}

function NotesEditor({ data, file, errors, onFile, onPages }) {
  const preview = usePdfPreview(data.fileId);
  const [replacing, setReplacing] = useState(false);
  const pdfPages = preview.data?.numPages;
  const pages = useMemo(() => (data.pages == null ? "" : String(data.pages)), [data.pages]);

  return (
    <div className="flex flex-col gap-5">
      {file && !replacing ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <FileSummary file={file} />
          </div>
          <SecondaryButton className="h-9" onClick={() => setReplacing(true)} data-testid="pdf-replace">
            Replace PDF
          </SecondaryButton>
        </div>
      ) : (
        <div>
          <PdfDropzone
            onUploaded={(f) => {
              onFile(f);
              setReplacing(false);
              toast.success("PDF uploaded — save to use it");
            }}
          />
          {replacing ? (
            <button type="button" className="mt-2 text-xs font-bold text-slate-500 hover:text-brand" onClick={() => setReplacing(false)}>
              Keep the current PDF
            </button>
          ) : null}
        </div>
      )}
      <FieldError>{errors.fileId}</FieldError>
      <div className="flex flex-col gap-2">
        <Label htmlFor="notes-pages">Page count</Label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="notes-pages"
            type="number"
            min={1}
            value={pages}
            className="h-9 max-w-32 rounded-lg tabular-nums"
            onChange={(e) => onPages(e.target.value === "" ? null : Number(e.target.value))}
            data-testid="notes-pages"
          />
          {pdfPages && Number(pages) !== pdfPages ? (
            <button
              type="button"
              className="rounded-full px-3 py-1.5 text-xs font-bold text-brand hover:bg-slate-100"
              onClick={() => onPages(pdfPages)}
              data-testid="notes-use-pdf-pages"
            >
              Use {pdfPages} from the PDF
            </button>
          ) : null}
        </div>
        <FieldError>{errors.pages}</FieldError>
      </div>
      {data.fileId ? (
        <div>
          <p className="mb-2 text-sm font-medium">First pages</p>
          <PdfPreview preview={preview} />
        </div>
      ) : null}
    </div>
  );
}
