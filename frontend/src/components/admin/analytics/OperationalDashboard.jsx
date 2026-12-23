import { useQuery } from "@tanstack/react-query";
import { IndianRupee, Percent, TrendingUp, UserPlus, Users, Wallet } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Card } from "@/components/admin/Card";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState } from "@/components/admin/QueryState";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { can } from "@/components/admin/roles";
import { BarList } from "@/components/admin/charts/BarList";
import { TimeSeriesChart } from "@/components/admin/charts/TimeSeriesChart";
import { compact, longDay } from "@/components/admin/charts/chartUtils";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { firstName, formatDateTime, formatINR } from "@/lib/format";

const inrCompact = (paise) => `₹${compact(paise / 100)}`;
const values = (series) => (series ?? []).map((r) => r.value);
const cumulative = (series) => values(series).reduce((acc, v) => [...acc, (acc.at(-1) ?? 0) + v], []);
/** Last 7 days vs the 7 before, as a whole-number percentage (null when there's nothing to compare). */
function weekTrend(series) {
  const v = values(series);
  if (v.length < 14) return null;
  const last = v.slice(-7).reduce((a, b) => a + b, 0);
  const prev = v.slice(-14, -7).reduce((a, b) => a + b, 0);
  if (!prev) return last ? { pct: 100, label: "vs prior 7 days" } : null;
  return { pct: Math.round(((last - prev) / prev) * 100), label: "vs prior 7 days" };
}

/** Chart card with a "Table" toggle so every value is reachable without hovering. */
function SeriesCard({ title, description, total, data, kind, formatValue, formatTick, testId }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card
      title={title}
      description={description}
      actions={
        <div className="flex items-center gap-3">
          <span className="tabular-nums text-sm font-bold text-ink">{total}</span>
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            className="rounded-full border border-slate-200/80 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-brand hover:text-brand"
            aria-pressed={asTable}
            data-testid={`${testId}-table-toggle`}
          >
            {asTable ? "Chart" : "Table"}
          </button>
        </div>
      }
    >
      {asTable ? (
        <div className="max-h-[220px] overflow-y-auto" data-testid={`${testId}-table`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] text-slate-500">
                <th className="py-1 font-bold">Day</th>
                <th className="py-1 text-right font-bold">Value</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.day} className="border-t border-slate-100">
                  <td className="py-1.5 text-slate-600">{longDay(d.day)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{formatValue(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <TimeSeriesChart data={data} kind={kind} formatValue={formatValue} formatTick={formatTick} label={`${title}, last 30 days`} testId={testId} />
      )}
    </Card>
  );
}

/** Dashboard for roles without analytics.view: student counts and activity, no money unless the API sends it. */
export function OperationalDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => api.get("/admin/dashboard") });
  const d = query.data;
  const k = d?.kpis;
  const money = d ? d.canSeeRevenue !== false && d.revenue != null : false;
  const sum = (rows) => rows?.reduce((s, r) => s + r.value, 0) ?? 0;

  return (
    <div data-testid="admin-dashboard">
      <PageHeader title={`Hello, ${firstName(user?.name ?? "")}`} description={money ? "How Cuspyd is doing: sign-ups, paying students and revenue." : "How Cuspyd is doing: sign-ups and paying students."} />
      {query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <>
          <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${money ? "lg:grid-cols-3 xl:grid-cols-6" : "lg:grid-cols-4"}`}>
            <StatCard label="Students" value={k?.students.toLocaleString("en-IN")} icon={Users} loading={!k} hint="All accounts" spark={cumulative(d?.signups)} data-testid="kpi-students" />
            <StatCard label="New in 7 days" value={k?.newStudents7d.toLocaleString("en-IN")} icon={UserPlus} loading={!k} trend={weekTrend(d?.signups)} spark={values(d?.signups).slice(-14)} data-testid="kpi-new" />
            <StatCard label="Paid students" value={k?.paidStudents.toLocaleString("en-IN")} icon={Wallet} loading={!k} hint="With access today" data-testid="kpi-paid" />
            <StatCard label="Conversion" value={`${k?.conversionPct ?? 0}%`} icon={Percent} loading={!k} hint="Paid ÷ all students" data-testid="kpi-conversion" />
            {money ? (
              <>
            <StatCard label="Revenue, 30 days" value={formatINR(k?.revenue30d)} icon={TrendingUp} loading={!k} trend={weekTrend(d?.revenue)} spark={values(d?.revenue)} data-testid="kpi-revenue30" />
            <StatCard label="Total revenue" value={formatINR(k?.revenueTotal)} icon={IndianRupee} loading={!k} hint="All paid orders" data-testid="kpi-revenue-total" />
              </>
            ) : null}
          </div>

          <div className={`mt-4 grid gap-4 ${money ? "lg:grid-cols-2" : ""}`}>
            {d ? (
              <>
                <SeriesCard
                  title="Sign-ups"
                  description="New student accounts per day, last 30 days"
                  total={sum(d.signups).toLocaleString("en-IN")}
                  data={d.signups}
                  kind="bar"
                  formatValue={(v) => `${v} sign-up${v === 1 ? "" : "s"}`}
                  formatTick={(v) => compact(v)}
                  testId="chart-signups"
                />
                {money ? (
                <SeriesCard
                  title="Revenue"
                  description="Paid orders per day, last 30 days"
                  total={formatINR(sum(d.revenue))}
                  data={d.revenue}
                  kind="area"
                  formatValue={formatINR}
                  formatTick={inrCompact}
                  testId="chart-revenue"
                />
                ) : null}
              </>
            ) : (
              <>
                <div className="h-[300px] animate-pulse rounded-xl bg-white" />
              </>
            )}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Students by track" description="Everyone who has signed up">
              {d ? <BarList items={d.byTrack} empty="No students yet." testId="breakdown-track" /> : <div className="h-32 animate-pulse rounded-xl bg-slate-50" />}
            </Card>
            <Card title="Active plan mix" description="Access that is live right now, by plan">
              {d ? <BarList items={d.planMix} empty="No one has an active plan yet." testId="breakdown-plans" /> : <div className="h-32 animate-pulse rounded-xl bg-slate-50" />}
            </Card>
          </div>

          {d && !d.recentOrders.length && !money ? null : (
          <Card title="Recent orders" className="mt-4" bodyClassName="p-0">
            <DataTable
              testId="recent-orders"
              isLoading={!d}
              rows={d?.recentOrders}
              empty="No orders yet."
              onRowClick={can(user, "orders") ? (row) => navigate(`/admin/orders/${row.id}`) : undefined}
              columns={[
                {
                  key: "student",
                  header: "Student",
                  cell: (r) => (
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{r.student}</p>
                      <p className="truncate text-xs text-slate-500">{r.email}</p>
                    </div>
                  ),
                },
                { key: "plan", header: "Plan" },
                { key: "amount", header: "Amount", cell: (r) => <span className="tabular-nums font-semibold text-ink">{formatINR(r.amount)}</span> },
                { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                { key: "createdAt", header: "Created", cell: (r) => <span className="whitespace-nowrap text-slate-500">{formatDateTime(r.createdAt)}</span> },
              ]}
            />
          </Card>
          )}
        </>
      )}
    </div>
  );
}
