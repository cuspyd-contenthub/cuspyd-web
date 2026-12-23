import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, FolderOpen, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Card, Chip, IconButton, MoveButtons, Switch, TypeIcon, lessonType, moveItem } from "./shared";

/** Shared mutations for the tree; every change refetches the course tree. */
export function useTreeActions(courseId) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-content"] });
  const run = useMutation({
    mutationFn: ({ method, path, body }) => api[method](path, body),
    onSuccess: (_d, vars) => vars.success && toast.success(vars.success),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: refresh,
  });
  const exec = (method, path, body, success) => run.mutateAsync({ method, path, body, success }).catch(() => null);
  return {
    busy: run.isPending,
    reorder: (entity, ids) => exec("post", "/admin/content/reorder", { entity, ids }),
    createSubject: (title) => exec("post", "/admin/content/subjects", { courseId, title }, "Subject added"),
    renameSubject: (id, title) => exec("patch", `/admin/content/subjects/${id}`, { title }),
    deleteSubject: (id) => exec("del", `/admin/content/subjects/${id}`, undefined, "Subject deleted"),
    createChapter: (subjectId, title) => exec("post", "/admin/content/chapters", { subjectId, title }, "Chapter added"),
    renameChapter: (id, title) => exec("patch", `/admin/content/chapters/${id}`, { title }),
    deleteChapter: (id) => exec("del", `/admin/content/chapters/${id}`, undefined, "Chapter deleted"),
    // Send every defaulted field: the API's partial schema fills omitted isFree/published/summary
    // with their defaults, so a one-field PATCH would silently reset the others.
    patchLesson: async (id, patch) => {
      const current = await api.get(`/admin/content/lessons/${id}`).catch((err) => toast.error(errorMessage(err)));
      if (!current) return null;
      const { isFree, published, summary } = current.lesson;
      return exec("patch", `/admin/content/lessons/${id}`, { isFree, published, summary, ...patch });
    },
  };
}

/** Text that turns into an input on "rename"; also used for the "add" rows. */
export function InlineTitle({ value = "", editing, onCancel, onSave, placeholder, testid, className }) {
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);
  if (!editing) return null;
  const submit = async () => {
    if (!text.trim()) return;
    setSaving(true);
    await onSave(text.trim());
    setSaving(false);
  };
  return (
    <form
      className={cn("flex min-w-0 flex-1 items-center gap-1", className)}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <Input
        autoFocus
        value={text}
        placeholder={placeholder}
        disabled={saving}
        className="h-9 rounded-xl bg-white"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onCancel()}
        aria-label={placeholder}
        data-testid={`${testid}-input`}
      />
      <IconButton label="Save" type="submit" disabled={!text.trim() || saving} className="text-brand" data-testid={`${testid}-save`}>
        <Check className="size-4" />
      </IconButton>
      <IconButton label="Cancel" onClick={onCancel}>
        <X className="size-4" />
      </IconButton>
    </form>
  );
}

export function SyllabusTree({ subjects, actions, confirm, onAddLesson }) {
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [addingSubject, setAddingSubject] = useState(false);
  const toggle = (id) =>
    setCollapsed((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  return (
    <div className="flex flex-col gap-4" data-testid="syllabus-tree">
      {!subjects.length && !addingSubject ? (
        <Card className="grid place-items-center p-10 text-center">
          <FolderOpen className="size-10 text-brand" />
          <p className="mt-3 font-heading text-lg font-semibold text-ink">This course has no subjects yet</p>
          <p className="mt-1 text-sm text-slate-600">Subjects hold chapters, and chapters hold lessons.</p>
        </Card>
      ) : null}
      {subjects.map((subject, si) => (
        <SubjectBlock
          key={subject.id}
          subject={subject}
          index={si}
          count={subjects.length}
          open={!collapsed.has(subject.id)}
          onToggle={() => toggle(subject.id)}
          onMove={(i, step) => actions.reorder("subjects", moveItem(subjects, i, step).map((s) => s.id))}
          actions={actions}
          confirm={confirm}
          onAddLesson={onAddLesson}
        />
      ))}
      {addingSubject ? (
        <Card className="p-3 shadow-none">
          <InlineTitle
            editing
            placeholder="Subject name, e.g. Dental Materials"
            testid="new-subject"
            onCancel={() => setAddingSubject(false)}
            onSave={async (t) => {
              await actions.createSubject(t);
              setAddingSubject(false);
            }}
          />
        </Card>
      ) : (
        <button
          type="button"
          onClick={() => setAddingSubject(true)}
          className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-200 bg-white/60 p-4 text-sm font-bold text-brand transition hover:border-brand hover:bg-slate-100"
          data-testid="add-subject"
        >
          <Plus className="size-4" /> Add subject
        </button>
      )}
    </div>
  );
}

function SubjectBlock({ subject, index, count, open, onToggle, onMove, actions, confirm, onAddLesson }) {
  const [renaming, setRenaming] = useState(false);
  const [addingChapter, setAddingChapter] = useState(false);
  const lessonCount = subject.chapters.reduce((n, c) => n + c.lessons.length, 0);

  return (
    <Card className="overflow-hidden" data-testid={`subject-${subject.id}`}>
      <div className="group/row flex items-center gap-2 px-3 py-3 sm:px-4">
        {renaming ? (
          <InlineTitle
            editing
            value={subject.title}
            placeholder="Subject name"
            testid={`subject-${subject.id}-rename`}
            onCancel={() => setRenaming(false)}
            onSave={async (t) => {
              await actions.renameSubject(subject.id, t);
              setRenaming(false);
            }}
          />
        ) : (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            onClick={onToggle}
            aria-expanded={open}
            data-testid={`subject-${subject.id}-toggle`}
          >
            <ChevronDown className={cn("size-4 shrink-0 text-slate-400 transition-transform", !open && "-rotate-90")} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold text-ink">{subject.title}</span>
              <span className="text-xs text-slate-500 tabular-nums">
                {subject.chapters.length} {subject.chapters.length === 1 ? "chapter" : "chapters"} · {lessonCount}{" "}
                {lessonCount === 1 ? "lesson" : "lessons"}
              </span>
            </span>
          </button>
        )}
        {!renaming ? (
          <span className="flex shrink-0 items-center opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            <MoveButtons index={index} count={count} onMove={onMove} disabled={actions.busy} testid={`subject-${subject.id}`} />
            <IconButton label="Rename subject" onClick={() => setRenaming(true)} data-testid={`subject-${subject.id}-rename`}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label="Delete subject"
              className="hover:bg-rose-50 hover:text-rose-600"
              data-testid={`subject-${subject.id}-delete`}
              onClick={async () => {
                if (subject.chapters.length) {
                  toast.error("Delete this subject's chapters first");
                  return;
                }
                if (await confirm({ title: `Delete “${subject.title}”?`, confirmLabel: "Delete subject", danger: true })) actions.deleteSubject(subject.id);
              }}
            >
              <Trash2 className="size-4" />
            </IconButton>
          </span>
        ) : null}
      </div>
      {open ? (
        <div className="flex flex-col border-t border-slate-100">
          {subject.chapters.map((chapter, ci) => (
            <ChapterBlock
              key={chapter.id}
              chapter={chapter}
              index={ci}
              count={subject.chapters.length}
              onMove={(i, step) => actions.reorder("chapters", moveItem(subject.chapters, i, step).map((c) => c.id))}
              actions={actions}
              confirm={confirm}
              onAddLesson={onAddLesson}
            />
          ))}
          {addingChapter ? (
            <div className="border-t border-slate-100 px-3 py-2 sm:px-4">
              <InlineTitle
                editing
                placeholder="Chapter name"
                testid={`subject-${subject.id}-new-chapter`}
                onCancel={() => setAddingChapter(false)}
                onSave={async (t) => {
                  await actions.createChapter(subject.id, t);
                  setAddingChapter(false);
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddingChapter(true)}
              className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-[13px] font-medium text-slate-500 hover:bg-slate-50 hover:text-brand"
              data-testid={`subject-${subject.id}-add-chapter`}
            >
              <Plus className="size-4" /> Add chapter
            </button>
          )}
        </div>
      ) : null}
    </Card>
  );
}

function ChapterBlock({ chapter, index, count, onMove, actions, confirm, onAddLesson }) {
  const [renaming, setRenaming] = useState(false);
  return (
    <section className="border-t border-slate-100 first:border-t-0" data-testid={`chapter-${chapter.id}`}>
      <div className="group/row flex h-10 items-center gap-2 bg-slate-50/80 px-3 sm:px-4">
        {renaming ? (
          <InlineTitle
            editing
            value={chapter.title}
            placeholder="Chapter name"
            testid={`chapter-${chapter.id}-rename`}
            onCancel={() => setRenaming(false)}
            onSave={async (t) => {
              await actions.renameChapter(chapter.id, t);
              setRenaming(false);
            }}
          />
        ) : (
          <>
            <span className="text-xs font-medium text-slate-400 tabular-nums">Ch {index + 1}</span>
            <h3 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-700">{chapter.title}</h3>
            <span className="flex items-center opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            <MoveButtons index={index} count={count} onMove={onMove} disabled={actions.busy} testid={`chapter-${chapter.id}`} />
            <IconButton label="Rename chapter" onClick={() => setRenaming(true)} data-testid={`chapter-${chapter.id}-rename`}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label="Delete chapter"
              className="hover:bg-rose-50 hover:text-rose-600"
              data-testid={`chapter-${chapter.id}-delete`}
              onClick={async () => {
                if (chapter.lessons.length) {
                  toast.error("Delete this chapter's lessons first");
                  return;
                }
                if (await confirm({ title: `Delete “${chapter.title}”?`, confirmLabel: "Delete chapter", danger: true })) actions.deleteChapter(chapter.id);
              }}
            >
              <Trash2 className="size-4" />
            </IconButton>
            </span>
          </>
        )}
      </div>
      <ul className="divide-y divide-slate-100">
        {chapter.lessons.map((lesson, li) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            index={li}
            count={chapter.lessons.length}
            actions={actions}
            onMove={(i, step) => actions.reorder("lessons", moveItem(chapter.lessons, i, step).map((l) => l.id))}
          />
        ))}
      </ul>
      <div className="border-t border-slate-100 px-3 py-1.5 sm:px-4">
        <button
          type="button"
          onClick={() => onAddLesson(chapter)}
          className="flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] font-medium text-slate-500 hover:bg-slate-100 hover:text-brand"
          data-testid={`chapter-${chapter.id}-add-lesson`}
        >
          <Plus className="size-3.5" /> Add lesson
        </button>
      </div>
    </section>
  );
}

function LessonRow({ lesson, index, count, actions, onMove }) {
  const t = lessonType(lesson.type);
  const items =
    lesson.type === "flashcards"
      ? `${lesson.itemCount} ${lesson.itemCount === 1 ? "card" : "cards"}`
      : lesson.type === "mcq_set" || lesson.type === "test"
        ? `${lesson.itemCount} ${lesson.itemCount === 1 ? "question" : "questions"}`
        : null;
  return (
    <li className="group/row flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 hover:bg-slate-50/60 sm:flex-nowrap sm:px-4" data-testid={`lesson-row-${lesson.id}`}>
      <Link to={`/admin/content/lessons/${lesson.id}`} className="group flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto" data-testid={`lesson-link-${lesson.id}`}>
        <TypeIcon type={lesson.type} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink group-hover:text-brand">{lesson.title}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            {t.label}
            {items ? <span className="tabular-nums">· {items}</span> : null}
          </span>
        </span>
      </Link>
      <span className="ml-11 flex items-center gap-1.5 sm:ml-0">
        <StatusToggle
          on={lesson.isFree}
          onLabel="Free"
          offLabel="Paid"
          onTone="green"
          title={lesson.isFree ? "Free for every student on this track. Click to make it paid." : "Needs a plan. Click to make it free."}
          onChange={(v) => actions.patchLesson(lesson.id, { isFree: v })}
          testid={`lesson-${lesson.id}-free`}
        />
        <StatusToggle
          on={lesson.published}
          onLabel="Live"
          offLabel="Draft"
          onTone="blue"
          offTone="amber"
          title={lesson.published ? "Visible to students. Click to unpublish." : "Hidden from students. Click to publish."}
          onChange={(v) => actions.patchLesson(lesson.id, { published: v })}
          testid={`lesson-${lesson.id}-published`}
        />
        <span className="opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <MoveButtons index={index} count={count} onMove={onMove} disabled={actions.busy} testid={`lesson-${lesson.id}`} />
        </span>
      </span>
    </li>
  );
}

const TOGGLE_TONES = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 hover:bg-emerald-100",
  blue: "bg-blue-50 text-brand ring-brand/15 hover:bg-blue-100",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20 hover:bg-amber-100",
  gray: "bg-white text-slate-500 ring-slate-300/60 hover:bg-slate-100",
};
const TOGGLE_DOTS = { green: "bg-emerald-500", blue: "bg-brand", amber: "bg-amber-500", gray: "bg-slate-300" };

/** A status badge that flips its state on click (e.g. Free ⇄ Paid). */
function StatusToggle({ on, onLabel, offLabel, onTone, offTone = "gray", title, onChange, testid }) {
  const tone = on ? onTone : offTone;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      title={title}
      onClick={() => onChange(!on)}
      data-testid={testid}
      className={cn(
        "inline-flex h-6 min-w-[60px] items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium ring-1 transition-colors ring-inset focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none",
        TOGGLE_TONES[tone],
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", TOGGLE_DOTS[tone])} />
      {on ? onLabel : offLabel}
    </button>
  );
}
