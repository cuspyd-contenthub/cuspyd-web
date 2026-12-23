import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookCheck, ChevronRight, Crown, Flame, Lock, Play, Sparkles, Target, Trophy } from "lucide-react";
import { Link } from "react-router";
import { ErrorState, LessonTypeIcon, Skeleton, retryServerErrors } from "@/components/student/kit";
import { CourseCover, ProgressRing } from "@/components/student/visuals";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LESSON_TYPE_LABELS, daysLeft, firstName, formatDate, formatDuration, trackLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: () => api.get("/me/dashboard"), retry: retryServerErrors });

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const TILE = "rounded-[1.75rem] border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(18,38,63,0.04)]";

/** Home: a personal "today" board — continue, daily practice, plan, stats and courses. */
export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useDashboard();

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · {trackLabel(data?.user ?? user)}
          </p>
          <h1 className="mt-1 font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-[2.4rem]" data-testid="dashboard-greeting">
            {greeting()}, {firstName(user?.name)}
          </h1>
        </div>
        {data ? <StreakPill days={data.streakDays} /> : null}
      </header>

      {error ? (
        <ErrorState className="mt-8" error={error} onRetry={refetch} title="We couldn't load your home screen" />
      ) : isLoading ? (
        <HomeSkeleton />
      ) : (
        <>
          <div className="mt-6 grid gap-4 lg:grid-cols-12">
            <ContinueTile data={data} className="lg:col-span-7 lg:row-span-2" />
            <PracticeTile data={data} className="lg:col-span-5" />
            <PlanTile data={data} className="lg:col-span-5" />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
            <MiniStat icon={BookCheck} label="Lessons done" value={data.stats.lessonsCompleted} testid="stat-lessons" />
            <MiniStat icon={Target} label="Accuracy" value={data.stats.mcqAccuracy === null ? "—" : `${data.stats.mcqAccuracy}%`} sub={`${data.stats.mcqsAnswered} answered`} testid="stat-mcqs" />
            <MiniStat icon={Trophy} label="Tests taken" value={data.stats.testsTaken} testid="stat-tests" />
          </div>

          {data.continueLearning.length > 1 ? (
            <section className="mt-10" data-testid="continue-learning">
              <SectionTitle title="Jump back in" />
              <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 [scrollbar-width:none]">
                {data.continueLearning.slice(1).map((item) => (
                  <Link
                    key={item.lessonId}
                    to={`/app/lessons/${item.lessonId}`}
                    data-testid={`continue-${item.lessonId}`}
                    className={cn(TILE, "flex w-72 shrink-0 snap-start items-center gap-3 p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-md")}
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-brand">
                      <LessonTypeIcon type={item.type} className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink">{item.title}</span>
                      <span className="block truncate text-xs text-slate-500">{item.courseTitle}</span>
                    </span>
                    <ChevronRight className="size-4 text-slate-300" />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <section className="mt-10">
            <SectionTitle title="Your courses" action={<Link to="/app/courses" className="text-sm font-bold text-brand hover:underline">See all</Link>} />
            <div className="-mx-4 mt-3 flex snap-x gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0 [scrollbar-width:none]">
              {data.courses.map((course, index) => (
                <CourseTile key={course.id} course={course} mine={index === 0} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SectionTitle({ title, action }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 className="font-heading text-xl font-extrabold tracking-tight text-ink">{title}</h2>
      {action}
    </div>
  );
}

function StreakPill({ days }) {
  const on = days > 0;
  return (
    <div
      className={cn("flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-bold", on ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/25" : "bg-white text-slate-500 ring-1 ring-slate-200")}
      data-testid="streak"
    >
      <span className={cn("grid size-8 place-items-center rounded-full", on ? "bg-white/20" : "bg-slate-100")}>
        <Flame className="size-4" />
      </span>
      {on ? `${days}-day streak` : "Start a streak today"}
    </div>
  );
}

/** Big "continue / up next" hero tile. */
function ContinueTile({ data, className }) {
  const recent = data.continueLearning[0];
  const item = recent ?? data.nextUp;
  const resume = Boolean(recent);
  return (
    <div className={cn("relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#0F2E52] via-navy to-brand p-6 text-white sm:p-8", className)} data-testid="continue-tile">
      <span aria-hidden className="bg-dots-light absolute inset-0 opacity-70" />
      <span aria-hidden className="absolute -top-24 -right-16 size-80 rounded-full bg-glow/25 blur-3xl" />
      <span aria-hidden className="absolute -bottom-20 left-1/3 size-60 rounded-full bg-brand/40 blur-3xl" />
      <div className="relative flex items-center gap-2 text-xs font-bold tracking-wide text-aqua">
        <span className="size-2 animate-pulse rounded-full bg-glow" />
        {resume ? "CONTINUE WHERE YOU LEFT OFF" : item ? "UP NEXT FOR YOU" : "ALL CAUGHT UP"}
      </div>
      {item ? (
        <div className="relative mt-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-50 backdrop-blur">
            <LessonTypeIcon type={item.type} className="size-3.5" />
            {LESSON_TYPE_LABELS[item.type]}
            {resume && item.type === "video" && item.positionSec > 0 ? ` · at ${formatDuration(item.positionSec)}` : ""}
          </span>
          <h2 className="mt-3 max-w-lg font-heading text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">{item.title}</h2>
          <p className="mt-2 text-sm text-blue-100/80">
            {item.courseTitle}
            {item.chapter ? ` · ${item.chapter}` : ""}
          </p>
        </div>
      ) : (
        <p className="relative mt-6 max-w-md text-lg text-blue-50">You've finished everything open to you. Pick another course below or unlock more with a plan.</p>
      )}
      {item ? (
        <Link
          to={`/app/lessons/${item.lessonId}`}
          className="relative mt-8 inline-flex w-fit items-center gap-3 rounded-full bg-white py-2 pr-6 pl-2 text-sm font-bold text-ink shadow-xl transition-transform hover:scale-[1.02] active:scale-[0.98]"
          data-testid="continue-cta"
        >
          <span className="grid size-9 place-items-center rounded-full bg-brand text-white">
            <Play className="size-4 fill-white" />
          </span>
          {resume ? "Resume" : "Start lesson"}
        </Link>
      ) : null}
    </div>
  );
}

/** Daily practice ring: questions answered today vs the goal. */
function PracticeTile({ data, className }) {
  const { mcqsAnswered, goal } = data.today;
  const pct = (mcqsAnswered / goal) * 100;
  const done = mcqsAnswered >= goal;
  return (
    <div className={cn(TILE, "flex items-center gap-5 p-5 sm:p-6", className)} data-testid="practice-tile">
      <ProgressRing value={pct} size={92} stroke={9} barClass={done ? "stroke-emerald-500" : "stroke-brand"} trackClass="stroke-blue-50" label={`${mcqsAnswered} of ${goal} questions today`}>
        <span className="text-center leading-none">
          <span className="block font-heading text-2xl font-extrabold text-ink">{mcqsAnswered}</span>
          <span className="text-[11px] font-semibold text-slate-400">/ {goal}</span>
        </span>
      </ProgressRing>
      <div className="min-w-0">
        <p className="text-xs font-bold tracking-wide text-slate-400">DAILY PRACTICE</p>
        <p className="mt-1 font-heading text-lg leading-snug font-extrabold text-ink">{done ? "Goal smashed today!" : `${goal - mcqsAnswered} questions to today's goal`}</p>
        {data.freeMcqsLeftToday !== null ? (
          <p className="mt-1 text-xs text-slate-500">
            <Sparkles className="mr-1 inline size-3.5 text-brand" />
            {data.freeMcqsLeftToday} free questions left today
          </p>
        ) : (
          <p className="mt-1 text-xs text-slate-500">Answer MCQs in any practice set to fill the ring.</p>
        )}
      </div>
    </div>
  );
}

function PlanTile({ data, className }) {
  if (data.isPaid) {
    const plan = data.plans[0];
    const left = daysLeft(plan.endsAt);
    return (
      <Link to="/app/plans" className={cn(TILE, "group flex items-center gap-4 p-5 transition-shadow hover:shadow-md sm:p-6", className)} data-testid="plan-status-paid">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-lg shadow-orange-500/25">
          <Crown className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-slate-400">YOUR PLAN</p>
          <p className="truncate font-heading text-lg font-extrabold text-ink">{plan.name}</p>
          <p className="text-xs text-slate-500">
            {left} days left · until {formatDate(plan.endsAt)}
            {data.plans.length > 1 ? ` · +${data.plans.length - 1} more` : ""}
          </p>
        </div>
        <ChevronRight className="size-5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
      </Link>
    );
  }
  return (
    <Link to="/app/plans" className={cn("group relative flex items-center gap-4 overflow-hidden rounded-[1.75rem] bg-gradient-to-r from-amber-50 to-orange-50 p-5 ring-1 ring-amber-200/70 sm:p-6", className)} data-testid="plan-status-free">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-lg shadow-orange-500/25">
        <Lock className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold tracking-wide text-amber-700">FREE PLAN</p>
        <p className="font-heading text-lg font-extrabold text-ink">Unlock every lesson</p>
        <p className="text-xs text-slate-600">Videos, notes, unlimited MCQs and tests for your year.</p>
      </div>
      <span className="hidden shrink-0 items-center gap-1 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white sm:inline-flex" data-testid="dashboard-upgrade">
        Upgrade <ArrowRight className="size-3.5" />
      </span>
    </Link>
  );
}

function MiniStat({ icon: Icon, label, value, sub, testid }) {
  return (
    <div className={cn(TILE, "flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5")} data-testid={testid}>
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600 sm:size-12">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="font-heading text-2xl leading-none font-extrabold tracking-tight text-ink sm:text-3xl">{value}</p>
        <p className="mt-1 text-xs font-semibold text-slate-500">
          {label}
          {sub ? <span className="hidden font-normal text-slate-400 sm:inline"> · {sub}</span> : null}
        </p>
      </div>
    </div>
  );
}

/** Course card used on Home (carousel) and the Courses tab (grid). */
export function CourseTile({ course, mine, className }) {
  const pct = course.lessonCount ? Math.round((course.completedCount / course.lessonCount) * 100) : 0;
  return (
    <Link
      to={`/app/courses/${course.slug}`}
      data-testid={`course-card-${course.slug}`}
      className={cn("group flex w-72 shrink-0 snap-start flex-col overflow-hidden rounded-[1.75rem] bg-white ring-1 ring-slate-200/70 transition-all hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgba(18,38,63,0.45)] sm:w-80", className)}
    >
      <CourseCover course={course} className="h-32 p-4">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold backdrop-blur">{course.track === "mds" ? "PG entrance" : `BDS · Year ${course.bdsYear}`}</span>
          {mine ? <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink">Your track</span> : null}
        </div>
      </CourseCover>
      <div className="flex flex-1 items-center gap-4 p-4">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-heading text-lg font-extrabold tracking-tight text-ink group-hover:text-brand">{course.title}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            {course.unlocked ? (
              <span className="font-semibold text-emerald-600">All unlocked</span>
            ) : (
              <>
                <Lock className="size-3" /> {course.openCount}/{course.lessonCount} open
              </>
            )}
            <span className="text-slate-300">·</span>
            {course.lessonCount} lessons
          </p>
        </div>
        <ProgressRing value={pct} size={46} stroke={5} trackClass="stroke-slate-100" label={`${pct}% complete`}>
          <span className="text-[11px] font-bold text-ink">{pct}%</span>
        </ProgressRing>
      </div>
    </Link>
  );
}

function HomeSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-72 rounded-[1.75rem] lg:col-span-7 lg:row-span-2" />
        <Skeleton className="h-36 rounded-[1.75rem] lg:col-span-5" />
        <Skeleton className="h-32 rounded-[1.75rem] lg:col-span-5" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-32 rounded-[1.75rem]" />
        ))}
      </div>
    </div>
  );
}
