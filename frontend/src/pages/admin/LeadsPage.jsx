import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Inbox, Tag } from "lucide-react";
import { Link } from "react-router";
import { PersonCell } from "@/components/admin/Avatar";
import { EmptyState } from "@/components/admin/EmptyState";
import { OverviewTabs } from "@/components/admin/OverviewTabs";
import { Card } from "@/components/admin/Card";
import { DataTable } from "@/components/admin/DataTable";
import { ExportButton } from "@/components/admin/ExportButton";
import { SearchInput, useUrlFilters } from "@/components/admin/FilterBar";
import { ActiveFilters, DateRangeFilter, FacetFilter, FilterToolbar, joinList, listSummary, parseList, rangeLabel } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Chip } from "@/components/admin/StatusBadge";
import { btn } from "@/components/admin/buttons";
import { api, qs } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

const PAGE_SIZE = 25;

// Same list as LEAD_INTEREST_VALUES in backend/src/routes/admin/filters.js.
const INTERESTS = ["1st year BDS", "2nd year BDS", "3rd year BDS", "Final year BDS", "NEET MDS / NExT", "Hands-on program", "newsletter"];
const interestLabel = (i) => (i === "newsletter" ? "Newsletter" : i);
const VIEWS = [
  { value: "", label: "All leads", params: {} },
  { value: "Hands-on program", label: "Hands-on enquiries", params: { interest: "Hands-on program" }, tone: "violet" },
  { value: "newsletter", label: "Newsletter", params: { interest: "newsletter" }, tone: "blue" },
];

const INTEREST_OPTIONS = INTERESTS.map((i) => ({ value: i, label: interestLabel(i) }));

export function LeadsPage() {
  const [f, setF] = useUrlFilters();
  const interests = parseList(f.interest);
  const base = { q: f.q, from: f.from, to: f.to };
  const filters = { ...base, interest: joinList(interests) };
  const params = { ...filters, page: f.page, pageSize: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["admin", "leads", params],
    queryFn: () => api.get(`/admin/leads${qs(params)}`),
    placeholderData: keepPreviousData,
  });
  const chips = [
    interests.length && { key: "interest", label: "Interest", value: listSummary(INTEREST_OPTIONS, interests), onRemove: () => setF({ interest: "" }) },
    (f.from || f.to) && { key: "date", label: "Received", value: rangeLabel(f.from, f.to), onRemove: () => setF({ from: "", to: "" }) },
    f.q && { key: "q", label: "Search", value: `“${f.q}”`, onRemove: () => setF({ q: "" }) },
  ].filter(Boolean);
  const tabValue = interests.length === 0 ? "" : interests.length === 1 && VIEWS.some((v) => v.value === interests[0]) ? interests[0] : "__other";

  return (
    <div data-testid="admin-leads">
      <PageHeader
        title="Leads"
        description="Trial requests, hands-on enquiries and newsletter sign-ups from the website."
        actions={<ExportButton dataset="leads" params={filters} />}
      />
      <OverviewTabs endpoint="/admin/leads" queryKey={["admin", "leads"]} tabs={VIEWS} value={tabValue} onChange={(interest) => setF({ interest })} baseParams={base} testId="leads-views" />
      <Card className="mt-4" bodyClassName="p-0">
        <FilterToolbar
          search={<SearchInput value={f.q} onChange={(q) => setF({ q })} placeholder="Search name, email or phone" testId="leads-search" className="sm:w-full" />}
          end={
            query.data ? (
              <span className="text-xs text-slate-500 tabular-nums" data-testid="leads-total">
                {query.data.total.toLocaleString("en-IN")} lead{query.data.total === 1 ? "" : "s"}
              </span>
            ) : null
          }
          chips={<ActiveFilters chips={chips} onClearAll={() => setF({ q: "", interest: "", from: "", to: "" })} testId="leads-chips" />}
        >
          <FacetFilter label="Interest" icon={Tag} multiple options={INTEREST_OPTIONS} value={interests} onChange={(v) => setF({ interest: joinList(v) })} testId="leads-filter-interest" />
          <DateRangeFilter label="Received" from={f.from} to={f.to} onChange={({ from, to }) => setF({ from, to })} testId="leads-filter-date" />
        </FilterToolbar>
        <DataTable
          testId="leads-table"
          isLoading={query.isLoading}
          error={query.error}
          onRetry={query.refetch}
          rows={query.data?.items}
          empty={
            chips.length ? (
              <EmptyState icon={Inbox} title="No leads match these filters" description="Try a different search or interest." />
            ) : (
              <EmptyState
                icon={Inbox}
                title="No leads yet"
                description="Hands-on program enquiries and newsletter sign-ups from the website land here. Free-trial sign-ups become student accounts instead."
                action={
                  <Link to="/" className={btn.secondary}>
                    Open the website
                  </Link>
                }
              />
            )
          }
          columns={[
            {
              key: "name",
              header: "Name",
              cell: (l) => <PersonCell name={l.name} sub={l.email} className="max-w-72" />,
            },
            { key: "phone", header: "Phone", cell: (l) => <span className="tabular-nums text-xs whitespace-nowrap">{l.phone ?? "—"}</span> },
            { key: "interest", header: "Interest", cell: (l) => <Chip tone={l.interest === "newsletter" ? "blue" : l.interest === "Hands-on program" ? "violet" : "gray"}>{interestLabel(l.interest)}</Chip> },
            { key: "plan", header: "Plan", cell: (l) => <span className="whitespace-nowrap">{l.plan ?? "—"}</span> },
            { key: "createdAt", header: "Received", cell: (l) => <span className="whitespace-nowrap text-slate-500">{formatDateTime(l.createdAt)}</span> },
          ]}
        />
        <Pagination page={f.page} pageSize={PAGE_SIZE} total={query.data?.total} onPageChange={(page) => setF({ page })} />
      </Card>
    </div>
  );
}
