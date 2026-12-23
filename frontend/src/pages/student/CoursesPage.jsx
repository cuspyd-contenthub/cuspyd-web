import { ErrorState, Skeleton } from "@/components/student/kit";
import { CourseTile, useDashboard } from "@/pages/student/DashboardPage";

/** Courses tab: every course the student's track can see. */
export function CoursesPage() {
  const { data, isLoading, error, refetch } = useDashboard();
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-10" data-testid="courses-page">
      <h1 className="font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-[2.4rem]">Courses</h1>
      <p className="mt-1 text-slate-500">Your track comes first. Open a course to see its learning path.</p>
      {error ? (
        <ErrorState className="mt-8" error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-[1.75rem]" />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.courses.map((course, i) => (
            <CourseTile key={course.id} course={course} mine={i === 0} className="w-auto sm:w-auto" />
          ))}
        </div>
      )}
    </div>
  );
}
