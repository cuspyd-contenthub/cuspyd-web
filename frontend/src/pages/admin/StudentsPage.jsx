import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { EyeOff, GraduationCap, Layers, Plus, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { PersonCell } from "@/components/admin/Avatar";
import { Card } from "@/components/admin/Card";
import { DataTable } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { ExportButton } from "@/components/admin/ExportButton";
import { SearchInput, useUrlFilters } from "@/components/admin/FilterBar";
import { OverviewTabs } from "@/components/admin/OverviewTabs";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Chip, StatusBadge } from "@/components/admin/StatusBadge";
import { btn } from "@/components/admin/buttons";
import {
  ActiveFilters,
  DateRangeFields,
  FacetFilter,
  FilterGroup,
  FilterToolbar,
  MoreFilters,
  SortControl,
  ToggleChips,
  joinList,
  listSummary,
  parseList,
  rangeLabel,
} from "@/components/admin/filters";
import { can } from "@/components/admin/roles";
import { NewStudentDialog } from "@/components/admin/students/NewStudentDialog";
import { api, qs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, trackLabel } from "@/lib/format";

const PAGE_SIZE = 25;

export const TRACK_OPTIONS = [
  { value: "bds", label: "BDS" },
  { value: "mds", label: "NEET MDS / NExT" },
];
export const YEAR_OPTIONS = [
  { value: "1", label: "1st year", short: "1st" },
  { value: "2", label: "2nd year", short: "2nd" },
  { value: "3", label: "3rd year", short: "3rd" },
  { value: "4", label: "Final year", short: "Final" },
];
const ACTIVITY_OPTIONS = [
  { value: "7d", label: "Active in last 7 days" },
  { value: "30d", label: "Active in last 30 days" },
  { value: "inactive30", label: "Inactive 30+ days" },
  { value: "never", label: "Never logged in" },
];
const SORTS = [
  { value: "newest", label: "Newest", api: {} },
  { value: "oldest", label: "Oldest", api: { sort: "joined", dir: "asc" } },
  { value: "name", label: "Name A–Z", api: { sort: "name", dir: "asc" } },
  { value: "active", label: "Last active", api: { sort: "lastLogin", dir: "desc" } },
];

// Overview tabs: each one is a preset of the paid/status filters.
const VIEWS = [
  { value: "", label: "All students", params: {}, hint: "Everyone who signed up" },
  { value: "paid", label: "Paid", params: { paid: "yes" }, tone: "green", hint: "With an active plan" },
  { value: "free", label: "Free", params: { paid: "no" }, tone: "gray", hint: "On the free tier" },
  { value: "suspended", label: "Suspended", params: { status: "suspended" }, tone: "red", hint: "Can't log in" },
];

// URL keys the page owns (cleared by "Clear all"; `view` is the tab strip and stays).
const FILTER_KEYS = ["q", "track", "bdsYear", "plan", "activity", "joinedFrom", "joinedTo"];

/** BDS years in blue, MDS in violet, so tracks are scannable down the column. */
export function TrackBadge({ student }) {
  return <Chip tone={student.track === "mds" ? "violet" : "blue"}>{trackLabel(student)}</Chip>;
}

export function StudentsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const [f, setF] = useUrlFilters();
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => (await api.get("/plans")).plans, staleTime: 5 * 60_000 });
  const planOptions = (plans.data ?? []).map((p) => ({ value: p.slug, label: p.name }));

  const view = VIEWS.find((v) => v.value === (f.view ?? "")) ?? VIEWS[0];
  const sort = SORTS.find((s) => s.value === f.sort) ?? SORTS[0];
  const years = f.track === "mds" ? [] : parseList(f.bdsYear);
  const filters = {
    q: f.q,
    track: f.track,
    bdsYear: joinList(years),
    plan: f.plan,
    activity: f.activity,
    joinedFrom: f.joinedFrom,
    joinedTo: f.joinedTo,
  };
  const params = { ...filters, ...view.params, ...sort.api, page: f.page, pageSize: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["admin", "students", params],
    queryFn: () => api.get(`/admin/students${qs(params)}`),
    placeholderData: keepPreviousData,
  });

  const chips = [
    f.track && { key: "track", label: "Track", value: TRACK_OPTIONS.find((o) => o.value === f.track)?.label ?? f.track, onRemove: () => setF({ track: "" }) },
    years.length && { key: "bdsYear", label: "BDS year", value: listSummary(YEAR_OPTIONS, years, { max: 4 }), onRemove: () => setF({ bdsYear: "" }) },
    f.plan && { key: "plan", label: "Plan", value: planOptions.find((o) => o.value === f.plan)?.label ?? f.plan, onRemove: () => setF({ plan: "" }) },
    f.activity && { key: "activity", label: "Activity", value: ACTIVITY_OPTIONS.find((o) => o.value === f.activity)?.label ?? f.activity, onRemove: () => setF({ activity: "" }) },
    (f.joinedFrom || f.joinedTo) && { key: "joined", label: "Joined", value: rangeLabel(f.joinedFrom, f.joinedTo), onRemove: () => setF({ joinedFrom: "", joinedTo: "" }) },
    f.q && { key: "q", label: "Search", value: `“${f.q}”`, onRemove: () => setF({ q: "" }) },
  ].filter(Boolean);
  const panelCount = [f.activity, f.joinedFrom || f.joinedTo].filter(Boolean).length;
  const filtered = chips.length > 0 || view.value;
  const masked = query.data?.items?.some((s) => s.piiMasked);

  return (
    <div data-testid="admin-students">
      <PageHeader
        title="Students"
        description="Everyone who has signed up. Open a student to edit their track, grant access or suspend them."
        actions={
          <>
            <ExportButton dataset="students" params={{ ...filters, ...view.params, ...sort.api }} />
            {can(user, "students.create") ? (
              <button type="button" className={btn.primary} onClick={() => setCreating(true)} data-testid="students-new">
                <Plus /> New student
              </button>
            ) : null}
          </>
        }
      />
      <OverviewTabs
        endpoint="/admin/students"
        queryKey={["admin", "students"]}
        tabs={VIEWS}
        value={view.value}
        onChange={(v) => setF({ view: v })}
        baseParams={filters}
        testId="students-views"
      />
      <Card className="mt-4" bodyClassName="p-0">
        <FilterToolbar
          search={<SearchInput value={f.q} onChange={(q) => setF({ q })} placeholder="Search name, email or phone" testId="students-search" className="sm:w-full" />}
          end={
            <>
              {query.data ? (
                <span className="hidden text-xs text-slate-500 tabular-nums md:inline" data-testid="students-total">
                  {query.data.total.toLocaleString("en-IN")} student{query.data.total === 1 ? "" : "s"}
                </span>
              ) : null}
              <SortControl options={SORTS} value={sort.value} onChange={(s) => setF({ sort: s === "newest" ? "" : s })} testId="students-sort" />
            </>
          }
          chips={<ActiveFilters chips={chips} onClearAll={() => setF(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])))} testId="students-chips" />}
        >
          <FacetFilter label="Track" icon={GraduationCap} options={TRACK_OPTIONS} value={f.track ?? ""} onChange={(track) => setF({ track, ...(track === "mds" ? { bdsYear: "" } : {}) })} testId="students-filter-track" />
          {f.track !== "mds" ? (
            <FacetFilter label="BDS year" multiple options={YEAR_OPTIONS} value={years} onChange={(v) => setF({ bdsYear: joinList(v) })} testId="students-filter-year" />
          ) : null}
          <FacetFilter label="Plan" icon={Layers} options={planOptions} value={f.plan ?? ""} onChange={(plan) => setF({ plan })} testId="students-filter-plan" emptyLabel="Loading plans…" />
          <MoreFilters count={panelCount} onClear={() => setF({ activity: "", joinedFrom: "", joinedTo: "" })} testId="students-more-filters">
            <FilterGroup label="Activity">
              <ToggleChips label="Activity" options={ACTIVITY_OPTIONS} value={f.activity ?? ""} onChange={(activity) => setF({ activity })} testId="students-filter-activity" />
            </FilterGroup>
            <FilterGroup label="Joined">
              <DateRangeFields from={f.joinedFrom} to={f.joinedTo} onChange={({ from, to }) => setF({ joinedFrom: from, joinedTo: to })} testId="students-filter-joined" />
            </FilterGroup>
          </MoreFilters>
        </FilterToolbar>
        {masked ? (
          <p className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2 text-xs text-slate-500" data-testid="students-pii-note">
            <EyeOff className="size-3.5 text-slate-400" /> Contact details hidden for your role
          </p>
        ) : null}
        <DataTable
          testId="students-table"
          isLoading={query.isLoading}
          error={query.error}
          onRetry={query.refetch}
          rows={query.data?.items}
          empty={
            <EmptyState
              icon={Users}
              title={filtered ? "No students match these filters" : "No students yet"}
              description={filtered ? "Try a different search or clear the filters." : "Students appear here as soon as they sign up on the website."}
            />
          }
          onRowClick={(row) => navigate(`/admin/students/${row.id}`)}
          columns={[
            {
              key: "name",
              header: "Student",
              cell: (r) => <PersonCell name={r.name} sub={r.email} className="max-w-72" />,
            },
            {
              key: "phone",
              header: "Mobile",
              cell: (r) =>
                r.phone && !r.piiMasked ? (
                  <a href={`tel:${r.phone.replace(/\s/g, "")}`} onClick={(e) => e.stopPropagation()} className="tabular-nums text-xs font-semibold whitespace-nowrap text-ink hover:text-brand" data-testid="student-phone-link">
                    {r.phone}
                  </a>
                ) : (
                  <span className="tabular-nums text-xs whitespace-nowrap text-slate-400">{r.phone ?? "—"}</span>
                ),
            },
            { key: "track", header: "Track", cell: (r) => <TrackBadge student={r} /> },
            {
              key: "plans",
              header: "Plan",
              cell: (r) =>
                r.plans.length ? (
                  <div className="flex flex-col gap-1">
                    {r.plans.map((p, i) => (
                      <div key={i} className="whitespace-nowrap">
                        <p className="text-sm font-medium text-ink">{p.name}</p>
                        <p className="text-xs text-slate-500">until {formatDate(p.endsAt)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm text-slate-400">Free tier</span>
                ),
            },
            { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
            {
              key: "activity",
              header: "Joined / last login",
              cell: (r) => (
                <div className="text-xs whitespace-nowrap">
                  <p className="text-slate-700">{formatDate(r.createdAt)}</p>
                  <p className="text-slate-500">{r.lastLoginAt ? formatDateTime(r.lastLoginAt) : "Never logged in"}</p>
                </div>
              ),
            },
          ]}
        />
        <Pagination page={f.page} pageSize={PAGE_SIZE} total={query.data?.total} onPageChange={(page) => setF({ page })} />
      </Card>
      {can(user, "students.create") ? <NewStudentDialog open={creating} onOpenChange={setCreating} /> : null}
    </div>
  );
}
