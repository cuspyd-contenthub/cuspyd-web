import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Clock, Hourglass, Lock, Play } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ErrorState, LessonTypeIcon, Skeleton, retryServerErrors } from "@/components/student/kit";
import { UpgradeDialog } from "@/components/student/Upgrade";
import { CourseCover, ProgressRing } from "@/components/student/visuals";
import { api } from "@/lib/api";
import { LESSON_TYPE_LABELS, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A course as a learning path: pick a subject, then walk its chapters lesson by lesson. */
export function CoursePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [lockedLesson, setLockedLesson] = useState(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["course", slug],
    queryFn: () => api.get(`/courses/${slug}`),
    retry: retryServerErrors,
  });

  const subjects = data?.subjects ?? [];
  const lessonCount = (s) => s.chapters.reduce((n, c) => n + c.lessons.length, 0);
  const selectedId = Number(params.get("subject")) || subjects.find((s) => lessonCount(s) > 0)?.id || subjects[0]?.id;
  const subject = subjects.find((s) => s.id === selectedId);

  // The first open, unfinished lesson in this subject gets the "Up next" highlight.
  const nextId = useMemo(() => {
    for (const ch of subject?.chapters ?? []) for (const l of ch.lessons) if (!l.locked && !l.completed) return l.id;
    return null;
  }, [subject]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <BackButton />
        <ErrorState className="mt-6" error={error} onRetry={error.status === 404 ? undefined : refetch} title={error.status === 404 ? "Course not found" : "We couldn't load this course"} />
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1180px] px-4 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Skeleton className="h-48 rounded-[1.75rem]" />
        <Skeleton className="mt-6 h-10 w-2/3 rounded-full" />
        <Skeleton className="mt-6 h-96 rounded-[1.75rem]" />
      </div>
    );
  }

  const { course } = data;
  const pct = course.lessonCount ? Math.round((course.completedCount / course.lessonCount) * 100) : 0;
  const open = (lesson) => (lesson.locked ? setLockedLesson(lesson) : navigate(`/app/lessons/${lesson.id}`));

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pt-4 pb-10 sm:px-6 lg:px-10 lg:pt-10">
      <CourseCover course={course} className="rounded-[1.75rem] p-5 sm:p-8" data-testid="course-hero">
        <div className="flex items-start justify-between gap-4">
          <BackButton light />
          <ProgressRing value={pct} size={72} stroke={7} trackClass="stroke-white/20" barClass="stroke-white" label={`${pct}% complete`}>
            <span className="font-heading text-lg font-extrabold">{pct}%</span>
          </ProgressRing>
        </div>
        <p className="mt-4 text-xs font-bold tracking-wide text-white/80">{course.track === "mds" ? "NEET MDS / NEXT" : `BDS · YEAR ${course.bdsYear}`}</p>
        <h1 className="mt-1 font-heading text-3xl font-extrabold tracking-tight sm:text-5xl" data-testid="course-title">
          {course.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">{course.description}</p>
        <p className="mt-4 text-sm font-semibold text-white/90">
          {course.completedCount} of {course.lessonCount} lessons done
        </p>
      </CourseCover>

      {/* Subject switcher */}
      <div className="-mx-4 mt-6 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none]" role="tablist" aria-label="Subjects" data-testid="subject-tabs">
        {subjects.map((s) => {
          const active = s.id === selectedId;
          const n = lessonCount(s);
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setParams({ subject: String(s.id) }, { replace: true })}
              className={cn(
                "flex shrink-0 snap-start items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold whitespace-nowrap transition-all",
                active ? "bg-ink text-white shadow-lg shadow-slate-900/20" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300",
              )}
              data-testid={`subject-tab-${s.id}`}
            >
              {s.title}
              <span className={cn("rounded-full px-1.5 text-[11px]", active ? "bg-white/15" : "bg-slate-100 text-slate-500")}>{n || "soon"}</span>
            </button>
          );
        })}
      </div>

      {/* Learning path */}
      <div className="mt-6" data-testid="syllabus">
        {!subject || lessonCount(subject) === 0 ? (
          <div className="flex flex-col items-center rounded-[1.75rem] bg-white px-6 py-16 text-center ring-1 ring-slate-200/70">
            <span className="grid size-14 place-items-center rounded-2xl bg-blue-50 text-brand">
              <Hourglass className="size-6" />
            </span>
            <p className="mt-4 font-heading text-xl font-extrabold text-ink">Coming soon</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">Lessons for {subject?.title ?? "this subject"} are being prepared by our faculty.</p>
          </div>
        ) : (
          subject.chapters
            .filter((ch) => ch.lessons.length)
            .map((chapter, ci) => (
              <section key={chapter.id} className="mb-8 last:mb-0" data-testid={`subject-${subject.id}`}>
                <div className="mb-4 flex items-center gap-3">
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-500 ring-1 ring-slate-200">Unit {ci + 1}</span>
                  <h2 className="font-heading text-lg font-extrabold tracking-tight text-ink sm:text-xl">{chapter.title}</h2>
                  <span className="text-xs font-semibold text-slate-400">
                    {chapter.lessons.filter((l) => l.completed).length}/{chapter.lessons.length}
                  </span>
                </div>
                <ol className="relative">
                  {chapter.lessons.map((lesson, i) => (
                    <PathStep key={lesson.id} lesson={lesson} isNext={lesson.id === nextId} last={i === chapter.lessons.length - 1} onOpen={() => open(lesson)} />
                  ))}
                </ol>
              </section>
            ))
        )}
      </div>

      <UpgradeDialog lesson={lockedLesson} plans={data.plans} open={Boolean(lockedLesson)} onOpenChange={(o) => !o && setLockedLesson(null)} />
    </div>
  );
}

function BackButton({ light }) {
  return (
    <Link
      to="/app/courses"
      className={cn("grid size-10 place-items-center rounded-full backdrop-blur transition-colors", light ? "bg-white/15 text-white hover:bg-white/25" : "bg-white text-ink ring-1 ring-slate-200")}
      aria-label="Back to courses"
      data-testid="course-back"
    >
      <ArrowLeft className="size-5" />
    </Link>
  );
}

/** One stop on the path: a node on the line plus a lesson card. */
function PathStep({ lesson, isNext, last, onOpen }) {
  const state = lesson.completed ? "done" : lesson.locked ? "locked" : isNext ? "next" : "open";
  return (
    <li className="relative flex gap-4 pb-3 sm:gap-5">
      {!last ? (
        <span aria-hidden className={cn("absolute top-12 bottom-0 left-[23px] w-[3px] rounded-full", state === "done" ? "bg-emerald-300" : "bg-slate-200")} />
      ) : null}
      <span
        className={cn(
          "relative z-10 grid size-12 shrink-0 place-items-center rounded-full border-4 border-[#F4F7FB] transition-transform",
          state === "done" && "bg-emerald-500 text-white",
          state === "next" && "bg-brand text-white shadow-[0_0_0_6px_rgba(25,124,214,0.18)]",
          state === "open" && "bg-white text-brand ring-2 ring-blue-100",
          state === "locked" && "bg-slate-200 text-slate-400",
        )}
        aria-hidden
      >
        {state === "done" ? <Check className="size-5" strokeWidth={3} /> : state === "locked" ? <Lock className="size-4" /> : <LessonTypeIcon type={lesson.type} className="size-5" />}
      </span>
      <button
        type="button"
        onClick={onOpen}
        data-testid={`lesson-row-${lesson.id}`}
        data-locked={lesson.locked}
        className={cn(
          "group flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-4 py-3 text-left transition-all",
          state === "next" ? "bg-white shadow-[0_18px_40px_-20px_rgba(25,124,214,0.6)] ring-2 ring-brand/30" : "bg-white ring-1 ring-slate-200/70 hover:-translate-y-0.5 hover:shadow-md",
          state === "locked" && "bg-white/60",
        )}
      >
        <span className="min-w-0 flex-1">
          {state === "next" ? <span className="mb-0.5 block text-[11px] font-bold tracking-wide text-brand">UP NEXT</span> : null}
          <span className={cn("block font-bold leading-snug", state === "locked" ? "text-slate-500" : "text-ink group-hover:text-brand")}>{lesson.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            {LESSON_TYPE_LABELS[lesson.type]}
            {lesson.durationSec ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" /> {formatDuration(lesson.durationSec)}
              </span>
            ) : null}
            {lesson.isFree ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Free</span> : null}
          </span>
        </span>
        {state === "next" ? (
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-white">
            <Play className="size-4 fill-white" />
          </span>
        ) : state === "locked" ? (
          <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">Unlock</span>
        ) : null}
      </button>
    </li>
  );
}
