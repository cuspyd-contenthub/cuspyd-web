import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, ArrowUp, BookOpen, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { btn } from "@/components/admin/buttons";
import { CourseDialog } from "@/components/admin/content/CourseDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  Card,
  Chip,
  ErrorState,
  PageHeader,
  PrimaryButton,
  Skeleton,
  courseTrackLabel,
  moveItem,
  useConfirm,
} from "@/components/admin/content/shared";
import { api, errorMessage } from "@/lib/api";

export function ContentPage() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // { course } | null
  const [confirm, confirmDialog] = useConfirm();
  const query = useQuery({
    queryKey: ["admin-content", "courses"],
    queryFn: async () => (await api.get("/admin/content/courses")).courses,
  });
  const courses = query.data ?? [];

  const reorder = useMutation({
    mutationFn: (ids) => api.post("/admin/content/reorder", { entity: "courses", ids }),
    onMutate: async (ids) => {
      const prev = queryClient.getQueryData(["admin-content", "courses"]);
      queryClient.setQueryData(["admin-content", "courses"], ids.map((id) => prev.find((c) => c.id === id)));
      return { prev };
    },
    onError: (err, _ids, ctx) => {
      queryClient.setQueryData(["admin-content", "courses"], ctx.prev);
      toast.error(errorMessage(err));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin-content", "courses"] }),
  });

  const remove = useMutation({
    mutationFn: (id) => api.del(`/admin/content/courses/${id}`),
    onSuccess: () => {
      toast.success("Course deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div data-testid="content-page">
      <PageHeader
        crumbs={[{ label: "Content" }]}
        title="Courses"
        actions={
          <PrimaryButton onClick={() => setDialog({ course: null })} data-testid="new-course">
            <Plus className="size-4" /> New course
          </PrimaryButton>
        }
      >
        <p className="mt-1 max-w-xl text-sm text-slate-500">
          Each course is a syllabus of subjects, chapters and lessons. Students see courses in this order.
        </p>
      </PageHeader>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !courses.length ? (
        <Card className="grid place-items-center p-10 text-center" data-testid="courses-empty">
          <BookOpen className="size-10 text-brand" />
          <p className="mt-3 font-heading text-lg font-semibold text-ink">No courses yet</p>
          <p className="mt-1 text-sm text-slate-600">Create the first course, then build its syllabus.</p>
          <PrimaryButton className="mt-5" onClick={() => setDialog({ course: null })}>
            <Plus className="size-4" /> New course
          </PrimaryButton>
        </Card>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="course-list">
          {courses.map((course, index) => (
            <li key={course.id}>
              <CourseCard
                course={course}
                index={index}
                count={courses.length}
                busy={reorder.isPending}
                onMove={(step) => reorder.mutate(moveItem(courses, index, step).map((c) => c.id))}
                onEdit={() => setDialog({ course })}
                onDelete={async () => {
                  const ok = await confirm({
                    title: `Delete “${course.title}”?`,
                    description: "Only empty courses can be deleted. Remove its subjects first.",
                    confirmLabel: "Delete course",
                    danger: true,
                  });
                  if (ok) remove.mutate(course.id);
                }}
              />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setDialog({ course: null })}
              className="flex h-full min-h-56 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 text-sm font-medium text-slate-500 transition-colors hover:border-brand/40 hover:bg-blue-50/40 hover:text-brand"
              data-testid="new-course-card"
            >
              <span className="grid size-10 place-items-center rounded-full bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-200">
                <Plus className="size-5" />
              </span>
              New course
            </button>
          </li>
        </ol>
      )}

      {dialog ? (
        <CourseDialog key={dialog.course?.id ?? "new"} open onOpenChange={(o) => !o && setDialog(null)} course={dialog.course} />
      ) : null}
      {confirmDialog}
    </div>
  );
}

/** Cover colours: BDS years step from sky to violet; MDS is the deep brand gradient. */
const COVERS = {
  1: "from-sky-400 to-blue-600",
  2: "from-blue-500 to-indigo-600",
  3: "from-indigo-500 to-violet-600",
  4: "from-violet-500 to-fuchsia-600",
  mds: "from-navy via-[#1569B8] to-brand",
};
const coverMark = (c) => (c.track === "mds" ? "MDS" : ["", "1", "2", "3", "4"][c.bdsYear] ?? "");

function CourseCard({ course, index, count, busy, onMove, onEdit, onDelete }) {
  const to = `/admin/content/courses/${course.id}`;
  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-shadow hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.25)]" data-testid={`course-row-${course.slug}`}>
      <Link to={to} className={cn("relative block h-24 overflow-hidden bg-gradient-to-br", COVERS[course.track === "mds" ? "mds" : course.bdsYear] ?? COVERS[1])} tabIndex={-1} aria-hidden="true">
        <span className="bg-dots-light absolute inset-0" />
        <span className="absolute -right-2 -bottom-6 font-heading text-[5.5rem] leading-none font-bold text-white/15 select-none">{coverMark(course)}</span>
        <span className="absolute top-3 left-4 inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2 py-1 text-xs font-medium text-white backdrop-blur">
          <BookOpen className="size-3.5" /> {courseTrackLabel(course)}
        </span>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={to} className="min-w-0 font-heading text-[17px] leading-snug font-semibold text-ink hover:text-brand" data-testid={`course-link-${course.slug}`}>
            {course.title}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(btn.icon, "-mt-1 -mr-1 data-popup-open:bg-slate-100")} aria-label={`Actions for ${course.title}`} data-testid={`course-menu-${course.slug}`}>
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-52 rounded-xl border-slate-200 p-1 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.25)]">
              <DropdownMenuItem onClick={onEdit} className={MENU_ITEM} data-testid={`course-edit-${course.slug}`}>
                <Pencil /> Edit details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMove(-1)} disabled={busy || index === 0} className={MENU_ITEM} data-testid={`course-${course.slug}-up`}>
                <ArrowUp /> Move earlier
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMove(1)} disabled={busy || index === count - 1} className={MENU_ITEM} data-testid={`course-${course.slug}-down`}>
                <ArrowDown /> Move later
              </DropdownMenuItem>
              <DropdownMenuSeparator className="-mx-1 my-1 bg-slate-100" />
              <DropdownMenuItem onClick={onDelete} className={cn(MENU_ITEM, "text-rose-600 data-highlighted:bg-rose-50 data-highlighted:text-rose-700")} data-testid={`course-delete-${course.slug}`}>
                <Trash2 /> Delete course
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {course.description ? <p className="mt-1 line-clamp-2 text-sm text-slate-500">{course.description}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {course.published ? (
              <Chip tone="green" dot>
                Published
              </Chip>
            ) : (
              <Chip tone="amber" dot>
                Draft
              </Chip>
            )}
            <span className="tabular-nums">
              {course.lessonCount} {course.lessonCount === 1 ? "lesson" : "lessons"}
            </span>
          </div>
          <Link to={to} className={cn(btn.ghost, "text-brand hover:bg-blue-50 hover:text-brand")} data-testid={`course-open-${course.slug}`}>
            Syllabus <ArrowRight />
          </Link>
        </div>
      </div>
    </Card>
  );
}

const MENU_ITEM = "rounded-lg px-2.5 py-2 font-medium data-highlighted:bg-slate-100 data-highlighted:text-ink";
