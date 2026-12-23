import { BookOpen, CalendarClock, ChevronRight, Target } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "@/components/admin/Avatar";
import { Card } from "@/components/admin/Card";
import { EmptyState } from "@/components/admin/EmptyState";
import { Chip } from "@/components/admin/StatusBadge";
import { LESSON_TYPE_LABELS, daysLeft, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Plans ending in the next 14 days — who to nudge to renew. Props: items, linkable (students.view). */
export function RenewalsCard({ items, linkable }) {
  return (
    <Card title="Renewals due" description="Plans ending in the next 14 days" bodyClassName="p-0" data-testid="renewals">
      {items.length ? (
        <ul className="divide-y divide-slate-100">
          {items.map((r) => {
            const left = daysLeft(r.endsAt);
            const body = (
              <>
                <Avatar name={r.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{r.name}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {r.plan} · ends {formatDate(r.endsAt)}
                    {r.source === "grant" ? " · granted" : ""}
                  </span>
                </span>
                <Chip tone={left <= 3 ? "red" : left <= 7 ? "amber" : "gray"}>{left === 0 ? "Today" : `${left}d left`}</Chip>
                {linkable ? <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden /> : null}
              </>
            );
            const cls = "flex items-center gap-3 px-5 py-2.5";
            return (
              <li key={`${r.studentId}-${r.plan}`}>
                {linkable ? (
                  <Link to={`/admin/students/${r.studentId}`} className={cn(cls, "hover:bg-slate-50")} data-testid="renewal-row">
                    {body}
                  </Link>
                ) : (
                  <div className={cls} data-testid="renewal-row">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={CalendarClock} title="No renewals due" description="Nobody's plan ends in the next 14 days." className="py-10" />
      )}
    </Card>
  );
}

/** Lessons with the most learners in the period. */
export function TopLessonsCard({ items }) {
  return (
    <Card title="Top lessons" description="Most learners in this period" bodyClassName="p-0" data-testid="top-lessons">
      {items.length ? (
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
              <th className="px-5 py-2 font-medium">Lesson</th>
              <th className="w-20 px-2 py-2 text-right font-medium">Learners</th>
              <th className="w-28 py-2 pr-5 pl-2 text-right font-medium">Completed</th>
            </tr>
          </thead>
          <tbody>
            {items.map((l) => (
              <tr key={l.id} className="border-b border-slate-100 last:border-0">
                <td className="px-5 py-2.5">
                  <p className="truncate font-medium text-ink" title={l.title}>
                    {l.title}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {LESSON_TYPE_LABELS[l.type] ?? l.type} · {l.course}
                  </p>
                </td>
                <td className="px-2 py-2.5 text-right text-ink tabular-nums">{l.learners.toLocaleString("en-IN")}</td>
                <td className="py-2.5 pr-5 pl-2 text-right text-slate-600 tabular-nums">
                  {l.completions.toLocaleString("en-IN")}
                  <span className="text-slate-400"> · {l.learners ? Math.round((l.completions / l.learners) * 100) : 0}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <EmptyState icon={BookOpen} title="No lesson activity" description="No one opened a lesson in this period." className="py-10" />
      )}
    </Card>
  );
}

/** Subjects with the lowest MCQ accuracy (at least 3 answers). */
export function WeakSubjectsCard({ items }) {
  return (
    <Card title="Weakest subjects" description="Lowest MCQ accuracy in this period" bodyClassName="p-0" data-testid="weak-subjects">
      {items.length ? (
        <ul className="divide-y divide-slate-100">
          {items.map((s) => (
            <li key={`${s.course}-${s.subject}`} className="px-5 py-2.5" title={`${s.subject}: ${s.accuracy}% correct over ${s.answers} answers`}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{s.subject}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {s.course} · {s.answers.toLocaleString("en-IN")} answers
                  </span>
                </span>
                <span className="text-sm font-semibold text-ink tabular-nums">{s.accuracy}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(2, s.accuracy)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Target} title="Not enough answers yet" description="Subjects show up once they have 3 or more MCQ answers in the period." className="py-10" />
      )}
    </Card>
  );
}
