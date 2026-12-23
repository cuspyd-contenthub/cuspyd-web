import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Activity, BookCheck, ClipboardCheck, IndianRupee, ListChecks, Target, UserPlus, Users, Wallet } from "lucide-react";
import { Card } from "@/components/admin/Card";
import { useUrlFilters } from "@/components/admin/FilterBar";
import { NativeSelect } from "@/components/admin/FormField";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState } from "@/components/admin/QueryState";
import { StatCard } from "@/components/admin/StatCard";
import { can } from "@/components/admin/roles";
import { surface } from "@/components/admin/styles";
import { BarList } from "@/components/admin/charts/BarList";
import { api, qs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { firstName, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RenewalsCard, TopLessonsCard, WeakSubjectsCard } from "./ActionLists";
import { Funnel, TrackShare } from "./Breakdowns";
import { Segmented } from "./Segmented";
import { TrendCard } from "./TrendCard";

const RANGES = [
  { value: "7d", label: "7 days", short: "7D", text: "the last 7 days" },
  { value: "30d", label: "30 days", short: "30D", text: "the last 30 days" },
  { value: "90d", label: "90 days", short: "90D", text: "the last 90 days" },
  { value: "365d", label: "12 months", short: "12M", text: "the last 12 months" },
];
const TRACKS = [
  { value: "", label: "All students", short: "All" },
  { value: "bds", label: "BDS" },
  { value: "mds", label: "NEET MDS" },
];
const YEARS = [
  { value: "", label: "All years" },
  { value: "1", label: "1st year" },
  { value: "2", label: "2nd year" },
  { value: "3", label: "3rd year" },
  { value: "4", label: "Final year" },
];

const n = (v) => (v ?? 0).toLocaleString("en-IN");

/** % change vs the previous period, or null when there's nothing to compare against. */
function change(cur, prev, label) {
  if (cur == null || prev == null) return null;
  if (!prev) return cur ? null : { pct: 0, label };
  return { pct: Math.round(((cur - prev) / prev) * 1000) / 10, label };
}

function Kpi({ label, icon, value, cur, prev, spark, prevLabel, hint, loading, testId }) {
  const trend = change(cur, prev, prevLabel);
  return (
    <StatCard
      label={label}
      icon={icon}
      value={value}
      loading={loading}
      trend={trend}
      hint={trend ? undefined : (hint ?? (cur ? "Nothing in the previous period" : "None in this period"))}
      spark={spark}
      data-testid={testId}
    />
  );
}

export function AnalyticsDashboard() {
  const { user } = useAuth();
  const [f, setF] = useUrlFilters({ range: "30d", track: "", bdsYear: "" });
  const range = RANGES.find((r) => r.value === f.range) ?? RANGES[1];
  const params = { range: range.value, track: f.track, bdsYear: f.track === "bds" ? f.bdsYear : "" };
  const query = useQuery({
    queryKey: ["admin", "analytics", params],
    queryFn: () => api.get(`/admin/analytics${qs(params)}`),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const d = query.data;
  const c = d?.current;
  const p = d?.previous;
  const loading = !d;
  const prevLabel = `vs previous ${range.label}`;
  const scope = f.track === "mds" ? "NEET MDS students" : f.track === "bds" ? (f.bdsYear ? `BDS ${YEARS[f.bdsYear].label.toLowerCase()} students` : "BDS students") : "all students";

  return (
    <div data-testid="admin-dashboard">
      <PageHeader title={`Hello, ${firstName(user?.name ?? "")}`} description={`How Cuspyd is doing over ${range.text}, for ${scope}, compared with the ${range.label} before.`} />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center" data-testid="dashboard-controls">
        <Segmented label="Date range" value={range.value} onChange={(v) => setF({ range: v === "30d" ? "" : v })} options={RANGES} testId="dash-range" />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Segmented label="Track" value={f.track} onChange={(track) => setF({ track, bdsYear: "" })} options={TRACKS} testId="dash-track" />
          {f.track === "bds" ? (
            <NativeSelect aria-label="BDS year" value={f.bdsYear} onChange={(bdsYear) => setF({ bdsYear })} options={YEARS} className="h-9" data-testid="dash-year" />
          ) : null}
        </div>
      </div>

      {query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")} aria-busy={query.isFetching}>
          <div className={cn(surface, "mb-4 grid grid-cols-3 divide-x divide-slate-100")} data-testid="dash-totals">
            {[
              { label: "All students", value: d && n(d.totals.students), icon: Users },
              { label: "Paid right now", value: d && n(d.totals.paidStudents), icon: Wallet },
              { label: "Paid share", value: d && `${d.totals.paidShare}%`, icon: Target },
            ].map((t) => (
              <div key={t.label} className="flex min-w-0 items-center gap-3 px-3 py-3 sm:px-5">
                <span className="hidden size-8 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-400 sm:grid">
                  <t.icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs text-slate-500">{t.label}</p>
                  {t.value == null ? (
                    <div className="mt-1 h-5 w-12 animate-pulse rounded bg-slate-100" />
                  ) : (
                    <p className="font-heading text-lg leading-tight font-semibold text-ink tabular-nums">{t.value}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-testid="dash-kpis">
            <Kpi label="New sign-ups" icon={UserPlus} loading={loading} value={n(c?.signups)} cur={c?.signups} prev={p?.signups} spark={d?.series.map((r) => r.signups)} prevLabel={prevLabel} testId="kpi-signups" />
            <Kpi label="Revenue" icon={IndianRupee} loading={loading} value={formatINR(c?.revenue)} cur={c?.revenue} prev={p?.revenue} spark={d?.series.map((r) => r.revenue)} prevLabel={prevLabel} testId="kpi-revenue" />
            <Kpi label="Paying students" icon={Wallet} loading={loading} value={n(c?.payingStudents)} cur={c?.payingStudents} prev={p?.payingStudents} prevLabel={prevLabel} hint={c ? `${n(c.paidOrders)} paid order${c.paidOrders === 1 ? "" : "s"}` : undefined} testId="kpi-paying" />
            <Kpi label="Revenue per payer" icon={IndianRupee} loading={loading} value={formatINR(c?.arppu)} cur={c?.arppu} prev={p?.arppu} prevLabel={prevLabel} hint="ARPPU: revenue ÷ paying students" testId="kpi-arppu" />
            <Kpi label="Active learners" icon={Activity} loading={loading} value={n(c?.activeLearners)} cur={c?.activeLearners} prev={p?.activeLearners} spark={d?.series.map((r) => r.active)} prevLabel={prevLabel} testId="kpi-active" />
            <Kpi label="Lessons completed" icon={BookCheck} loading={loading} value={n(c?.lessonsCompleted)} cur={c?.lessonsCompleted} prev={p?.lessonsCompleted} prevLabel={prevLabel} testId="kpi-lessons" />
            <Kpi label="MCQs answered" icon={ListChecks} loading={loading} value={n(c?.mcqsAnswered)} cur={c?.mcqsAnswered} prev={p?.mcqsAnswered} prevLabel={prevLabel} testId="kpi-mcqs" />
            <StatCard
              label="MCQ accuracy"
              icon={Target}
              loading={loading}
              value={c?.mcqAccuracy == null ? "—" : `${c.mcqAccuracy}%`}
              hint={
                c?.mcqAccuracy == null
                  ? "No answers in this period"
                  : p?.mcqAccuracy == null
                    ? "Share of answers that were correct"
                    : `${c.mcqAccuracy - p.mcqAccuracy >= 0 ? "+" : ""}${c.mcqAccuracy - p.mcqAccuracy} pts ${prevLabel} (${p.mcqAccuracy}%)`
              }
              data-testid="kpi-accuracy"
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              {d ? <TrendCard series={d.series} rangeLabel={range.text} /> : <div className="h-[372px] animate-pulse rounded-xl border border-slate-200/80 bg-white" />}
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <Card title="Conversion funnel" description={`People who signed up in ${range.text}`} data-testid="funnel-card">
                {d ? <Funnel steps={d.funnel} /> : <div className="h-48 animate-pulse rounded-lg bg-slate-50" />}
              </Card>
              <Card bodyClassName="flex items-center gap-4 p-4" data-testid="tests-card">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-brand">
                  <ClipboardCheck className="size-4" aria-hidden />
                </span>
                <div className="grid flex-1 grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Test attempts</p>
                    <p className="font-heading text-lg font-semibold text-ink tabular-nums">{d ? n(d.tests.attempts) : "…"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Average score</p>
                    <p className="font-heading text-lg font-semibold text-ink tabular-nums">{d ? (d.tests.avgScore == null ? "—" : `${d.tests.avgScore}%`) : "…"}</p>
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Card title="Students by track" description="Everyone signed up, and the share paying today">
              {d ? <TrackShare items={d.studentsByTrack} /> : <div className="h-40 animate-pulse rounded-lg bg-slate-50" />}
            </Card>
            <Card title="Revenue by plan" description={`Paid orders in ${range.text}`}>
              {d ? (
                <BarList items={d.revenueByPlan} formatValue={formatINR} empty="No paid orders in this period." testId="revenue-by-plan" />
              ) : (
                <div className="h-40 animate-pulse rounded-lg bg-slate-50" />
              )}
            </Card>
            <Card title="Revenue by track" description={`Paid orders in ${range.text}`} className="md:col-span-2 xl:col-span-1">
              {d ? (
                <BarList items={d.revenueByTrack} formatValue={formatINR} empty="No paid orders in this period." testId="revenue-by-track" />
              ) : (
                <div className="h-40 animate-pulse rounded-lg bg-slate-50" />
              )}
            </Card>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            {d ? (
              <>
                <RenewalsCard items={d.expiringSoon} linkable={can(user, "students.view")} />
                <TopLessonsCard items={d.topLessons} />
                <WeakSubjectsCard items={d.weakSubjects} />
              </>
            ) : (
              [0, 1, 2].map((i) => <div key={i} className="h-64 animate-pulse rounded-xl border border-slate-200/80 bg-white" />)
            )}
          </div>
        </div>
      )}
    </div>
  );
}
