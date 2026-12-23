import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, CircleCheck, Lock, X } from "lucide-react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { BTN_PRIMARY, Chip, ErrorState, LessonTypeIcon, Skeleton, retryServerErrors, useInvalidateLearning } from "@/components/student/kit";
import { FlashcardPlayer } from "@/components/student/players/FlashcardPlayer";
import { McqPlayer } from "@/components/student/players/McqPlayer";
import { NotesViewer } from "@/components/student/players/NotesViewer";
import { TestPlayer } from "@/components/student/players/TestPlayer";
import { VideoPlayer } from "@/components/student/players/VideoPlayer";
import { Paywall } from "@/components/student/Upgrade";
import { ApiError, api, errorMessage } from "@/lib/api";
import { LESSON_TYPE_LABELS, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Lessons open in focus mode: a slim top bar, the content, and a fixed prev/next bar. */
export function LessonPage() {
  const { id } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["lesson", id],
    queryFn: () => api.get(`/lessons/${id}`),
    retry: retryServerErrors,
  });

  if (isLoading) {
    return (
      <FocusFrame>
        <div className="mx-auto max-w-4xl px-4 pt-8">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-4 h-10 w-2/3" />
          <Skeleton className="mt-8 aspect-video rounded-[1.75rem]" />
        </div>
      </FocusFrame>
    );
  }

  if (error) {
    if (error instanceof ApiError && error.status === 402 && error.code === "locked") {
      const { lesson, course, plans } = error.body;
      return (
        <FocusFrame course={course} title={lesson?.title}>
          <div className="mx-auto max-w-4xl px-4 pt-8 pb-12">
            <Paywall lesson={lesson} course={course} plans={plans} />
          </div>
        </FocusFrame>
      );
    }
    return (
      <FocusFrame>
        <div className="mx-auto max-w-xl px-4 pt-12">
          <ErrorState error={error} onRetry={error.status === 404 ? undefined : refetch} title={error.status === 404 ? "Lesson not found" : "We couldn't load this lesson"} />
        </div>
      </FocusFrame>
    );
  }

  const { lesson, course, subject, chapter, prev, next, progress } = data;

  return (
    <FocusFrame course={course} title={lesson.title} right={<CompleteButton lessonId={lesson.id} completed={progress.completed} />}>
      <div className="mx-auto w-full max-w-4xl px-4 pt-6 pb-32 sm:px-6 sm:pt-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-500" data-testid="lesson-breadcrumb">
          <Link to={`/app/courses/${course.slug}`} className="hover:text-brand" data-testid="breadcrumb-course">
            {course.title}
          </Link>
          <ChevronRight className="size-3 text-slate-300" />
          <span>{subject.title}</span>
          <ChevronRight className="size-3 text-slate-300" />
          <span className="text-slate-400">{chapter.title}</span>
        </nav>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Chip tone="blue" data-testid="lesson-type-chip">
            <LessonTypeIcon type={lesson.type} className="size-3.5" />
            {LESSON_TYPE_LABELS[lesson.type]}
          </Chip>
          {lesson.isFree ? <Chip tone="green">Free lesson</Chip> : null}
          {data.video?.durationSec ? <Chip tone="slate">{formatDuration(data.video.durationSec)}</Chip> : null}
        </div>
        <h1 className="mt-3 font-heading text-3xl leading-tight font-extrabold tracking-tight text-ink sm:text-[2.6rem]" data-testid="lesson-title">
          {lesson.title}
        </h1>
        {lesson.summary ? <p className="mt-2 max-w-2xl text-slate-600">{lesson.summary}</p> : null}

        <div className="mt-6 rounded-[1.75rem] bg-white p-4 shadow-[0_1px_2px_rgba(18,38,63,0.04)] ring-1 ring-slate-200/70 sm:p-8" data-testid={`lesson-content-${lesson.type}`}>
          <LessonBody data={data} />
        </div>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/85 backdrop-blur-xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Lesson navigation"
      >
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          {prev ? <NeighbourLink item={prev} dir="prev" /> : <span className="flex-1" />}
          {next ? <NeighbourLink item={next} dir="next" /> : <Link to={`/app/courses/${course.slug}`} className={cn(BTN_PRIMARY, "ml-auto")}>Finish course path</Link>}
        </div>
      </nav>
    </FocusFrame>
  );
}

/** Distraction-free frame: close button back to the course, lesson title, and an action on the right. */
function FocusFrame({ course, title, right, children }) {
  return (
    <div className="min-h-svh bg-[#F4F7FB]">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-3 sm:px-6">
          <Link
            to={course ? `/app/courses/${course.slug}` : "/app"}
            className="grid size-10 shrink-0 place-items-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
            aria-label={course ? `Close and go back to ${course.title}` : "Close"}
            data-testid="lesson-close"
          >
            <X className="size-5" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            {course ? <p className="truncate text-[11px] font-bold tracking-wide text-slate-400 uppercase">{course.title}</p> : null}
            {title ? <p className="truncate text-sm font-bold text-ink">{title}</p> : null}
          </div>
          <div className="flex min-w-10 shrink-0 justify-end">{right}</div>
        </div>
      </header>
      {children}
    </div>
  );
}

function LessonBody({ data }) {
  const { lesson, progress } = data;
  switch (lesson.type) {
    case "video":
      return <VideoPlayer key={lesson.id} lessonId={lesson.id} video={data.video} positionSec={progress.positionSec} />;
    case "notes":
      return <NotesViewer key={lesson.id} fileUrl={data.notes.fileUrl} title={lesson.title} />;
    case "mcq_set":
      return <McqPlayer key={lesson.id} questions={data.questions} freeMcqsLeftToday={data.freeMcqsLeftToday} />;
    case "flashcards":
      return <FlashcardPlayer key={lesson.id} cards={data.cards} subject={data.subject.title} />;
    case "test":
      return <TestPlayer key={lesson.id} lessonId={lesson.id} test={data.test} />;
    default:
      return <p className="text-sm text-slate-500">This lesson type isn't supported yet.</p>;
  }
}

function Breadcrumb({ course, subject, chapter }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm font-semibold text-slate-500" data-testid="lesson-breadcrumb">
      <Link to="/app" className="hover:text-brand">
        Dashboard
      </Link>
      {course ? (
        <>
          <ChevronRight className="size-3.5 text-slate-300" />
          <Link to={`/app/courses/${course.slug}`} className="hover:text-brand" data-testid="breadcrumb-course">
            {course.title}
          </Link>
        </>
      ) : null}
      {subject ? (
        <>
          <ChevronRight className="size-3.5 text-slate-300" />
          <span>{subject.title}</span>
        </>
      ) : null}
      {chapter ? (
        <>
          <ChevronRight className="size-3.5 text-slate-300" />
          <span className="text-slate-400">{chapter.title}</span>
        </>
      ) : null}
    </nav>
  );
}

function CompleteButton({ lessonId, completed }) {
  const invalidate = useInvalidateLearning();
  const mark = useMutation({
    mutationFn: (value) => api.post(`/lessons/${lessonId}/progress`, { completed: value }),
    onSuccess: (_, value) => {
      invalidate();
      if (value) toast.success("Marked as complete");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  if (completed) {
    return (
      <button
        type="button"
        onClick={() => mark.mutate(false)}
        disabled={mark.isPending}
        title="Mark as not complete"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-100 sm:px-4 sm:text-sm"
        data-testid="lesson-completed"
      >
        <CircleCheck className="size-4" /> <span className="hidden sm:inline">Completed</span>
      </button>
    );
  }
  return (
    <button type="button" onClick={() => mark.mutate(true)} disabled={mark.isPending} className={cn(BTN_PRIMARY, "shrink-0 px-3 py-2 text-xs sm:px-4 sm:text-sm")} data-testid="lesson-complete-button">
      <CircleCheck className="size-4" /> <span className="hidden sm:inline">Mark as complete</span><span className="sm:hidden">Done</span>
    </button>
  );
}

function NeighbourLink({ item, dir }) {
  const isNext = dir === "next";
  return (
    <Link
      to={`/app/lessons/${item.id}`}
      data-testid={`lesson-${dir}`}
      className={cn(
        "group flex min-w-0 items-center gap-2 rounded-full py-2 text-sm font-bold transition-all",
        isNext ? "ml-auto max-w-[65%] bg-brand pr-3 pl-5 text-white shadow-lg shadow-blue-600/25 hover:bg-[#156BBB]" : "max-w-[35%] pr-4 pl-2 text-slate-600 hover:bg-slate-100 hover:text-ink",
      )}
    >
      {isNext ? null : <ChevronLeft className="size-5 shrink-0" />}
      <span className="min-w-0">
        <span className={cn("block text-[10px] font-bold tracking-wide uppercase", isNext ? "text-blue-100" : "text-slate-400")}>{isNext ? "Next" : "Back"}</span>
        <span className="flex items-center gap-1.5 truncate">
          <span className="truncate">{item.title}</span>
          {item.locked ? <Lock className="size-3.5 shrink-0" aria-label="Locked" /> : null}
        </span>
      </span>
      {isNext ? <ChevronRight className="size-5 shrink-0" /> : null}
    </Link>
  );
}
