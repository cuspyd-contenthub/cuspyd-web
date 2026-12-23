import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { AddLessonDialog } from "@/components/admin/content/AddLessonDialog";
import { CourseDialog } from "@/components/admin/content/CourseDialog";
import { SyllabusTree, useTreeActions } from "@/components/admin/content/SyllabusTree";
import {
  Card,
  Chip,
  ErrorState,
  LESSON_TYPES,
  PageHeader,
  SecondaryButton,
  Skeleton,
  TypeIcon,
  courseTrackLabel,
  useConfirm,
} from "@/components/admin/content/shared";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export function CourseEditorPage() {
  const { id } = useParams();
  const courseId = Number(id);
  const [editing, setEditing] = useState(false);
  const [addTo, setAddTo] = useState(null); // chapter
  const [confirm, confirmDialog] = useConfirm();
  const actions = useTreeActions(courseId);
  const query = useQuery({
    queryKey: ["admin-content", "tree", courseId],
    queryFn: () => api.get(`/admin/content/courses/${courseId}/tree`),
  });

  if (query.isLoading) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-20" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const { course, subjects } = query.data;
  const lessons = subjects.flatMap((s) => s.chapters.flatMap((c) => c.lessons));

  return (
    <div data-testid="course-editor">
      <PageHeader
        crumbs={[{ label: "Content", to: "/admin/content" }, { label: course.title }]}
        title={course.title}
        actions={
          <SecondaryButton onClick={() => setEditing(true)} data-testid="course-edit">
            <Pencil className="size-4" /> Course details
          </SecondaryButton>
        }
      >
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Chip tone="brand">{courseTrackLabel(course)}</Chip>
          {course.published ? <Chip tone="green">Published</Chip> : <Chip tone="amber">Draft</Chip>}
          <span className="font-mono text-[11px] text-slate-500">/{course.slug}</span>
        </div>
      </PageHeader>

      <Card className="mb-6 grid grid-cols-2 gap-px overflow-hidden bg-blue-50 p-0 shadow-none sm:grid-cols-4 lg:grid-cols-7" data-testid="course-summary">
        <Stat label="Lessons" value={lessons.length} className="col-span-2 sm:col-span-1" />
        {LESSON_TYPES.map((t) => (
          <Stat key={t.value} label={t.label} value={lessons.filter((l) => l.type === t.value).length} icon={<TypeIcon type={t.value} className="size-7 rounded-lg [&_svg]:size-3.5" />} />
        ))}
        <Stat
          className="sm:col-span-2 lg:col-span-1"
          label="Free · Drafts"
          value={
            <>
              <span className="text-emerald-600">{lessons.filter((l) => l.isFree).length}</span>
              <span className="text-slate-300"> · </span>
              <span className="text-amber-600">{lessons.filter((l) => !l.published).length}</span>
            </>
          }
        />
      </Card>

      <SyllabusTree subjects={subjects} actions={actions} confirm={confirm} onAddLesson={setAddTo} />

      {editing ? <CourseDialog key={course.id} open onOpenChange={setEditing} course={course} /> : null}
      {addTo ? <AddLessonDialog chapter={addTo} onOpenChange={(o) => !o && setAddTo(null)} /> : null}
      {confirmDialog}
    </div>
  );
}

function Stat({ label, value, icon, className }) {
  return (
    <div className={cn("flex items-center gap-2.5 bg-white px-4 py-3", className)}>
      {icon}
      <div className="min-w-0">
        <p className="tabular-nums text-lg leading-none font-bold text-ink">{value}</p>
        <p className="mt-1 truncate text-[11px] font-semibold text-slate-500">{label}</p>
      </div>
    </div>
  );
}
