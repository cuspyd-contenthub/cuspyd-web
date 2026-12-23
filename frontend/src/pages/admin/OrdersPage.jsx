import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleDot, Layers, Receipt } from "lucide-react";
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
import { StatusBadge } from "@/components/admin/StatusBadge";
import {
  ActiveFilters,
  AmountRangeFields,
  DateRangeFilter,
  FacetFilter,
  FilterGroup,
  FilterToolbar,
  MoreFilters,
  SortControl,
  ToggleChips,
  amountLabel,
  joinList,
  listSummary,
  parseList,
  rangeLabel,
} from "@/components/admin/filters";
import { api, qs } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { TRACK_OPTIONS, YEAR_OPTIONS } from "./StudentsPage";

const PAGE_SIZE = 25;

const STATUS_OPTIONS = [
  { value: "paid", label: "Paid" },
  { value: "created", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];
const TABS = [
  { value: "", label: "All orders", params: {} },
  { value: "paid", label: "Paid", params: { status: "paid" }, tone: "green" },
  { value: "created", label: "Pending", params: { status: "created" }, tone: "gray" },
  { value: "failed", label: "Failed", params: { status: "failed" }, tone: "red" },
  { value: "refunded", label: "Refunded", params: { status: "refunded" }, tone: "amber" },
];
const BILLING_OPTIONS = [
  { value: "monthly", label: "Monthly" },
  { value: "annual", label: "Annual" },
];
const SORTS = [
  { value: "newest", label: "Newest", api: {} },
  { value: "oldest", label: "Oldest", api: { sort: "created", dir: "asc" } },
  { value: "amount", label: "Highest amount", api: { sort: "amount", dir: "desc" } },
];
const FILTER_KEYS = ["q", "status", "plan", "billing", "track", "bdsYear", "from", "to", "minAmount", "maxAmount"];

export function OrdersPage() {
  const navigate = useNavigate();
  const [f, setF] = useUrlFilters();
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => (await api.get("/plans")).plans, staleTime: 5 * 60_000 });
  const planOptions = (plans.data ?? []).map((p) => ({ value: p.slug, label: p.name }));

  const statuses = parseList(f.status);
  const years = f.track === "mds" ? [] : parseList(f.bdsYear);
  const sort = SORTS.find((s) => s.value === f.sort) ?? SORTS[0];
  // Everything except status: the tab strip counts each status with these.
  const base = {
    q: f.q,
    plan: f.plan,
    billing: f.billing,
    track: f.track,
    bdsYear: joinList(years),
    from: f.from,
    to: f.to,
    minAmount: f.minAmount,
    maxAmount: f.maxAmount,
  };
  const filters = { ...base, status: joinList(statuses) };
  const params = { ...filters, ...sort.api, page: f.page, pageSize: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["admin", "orders", params],
    queryFn: () => api.get(`/admin/orders${qs(params)}`),
    placeholderData: keepPreviousData,
  });

  const chips = [
    statuses.length && { key: "status", label: "Status", value: listSummary(STATUS_OPTIONS, statuses, { max: 4 }), onRemove: () => setF({ status: "" }) },
    f.plan && { key: "plan", label: "Plan", value: planOptions.find((o) => o.value === f.plan)?.label ?? f.plan, onRemove: () => setF({ plan: "" }) },
    f.billing && { key: "billing", label: "Billing", value: BILLING_OPTIONS.find((o) => o.value === f.billing)?.label ?? f.billing, onRemove: () => setF({ billing: "" }) },
    f.track && { key: "track", label: "Track", value: TRACK_OPTIONS.find((o) => o.value === f.track)?.label ?? f.track, onRemove: () => setF({ track: "", bdsYear: "" }) },
    years.length && { key: "bdsYear", label: "BDS year", value: listSummary(YEAR_OPTIONS, years, { max: 4 }), onRemove: () => setF({ bdsYear: "" }) },
    (f.from || f.to) && { key: "date", label: "Created", value: rangeLabel(f.from, f.to), onRemove: () => setF({ from: "", to: "" }) },
    (f.minAmount || f.maxAmount) && { key: "amount", label: "Amount", value: amountLabel(f.minAmount, f.maxAmount), onRemove: () => setF({ minAmount: "", maxAmount: "" }) },
    f.q && { key: "q", label: "Search", value: `“${f.q}”`, onRemove: () => setF({ q: "" }) },
  ].filter(Boolean);
  const panelCount = [f.billing, f.track, years.length, f.minAmount || f.maxAmount].filter(Boolean).length;
  const filtered = chips.length > 0;
  const tabValue = statuses.length === 0 ? "" : statuses.length === 1 ? statuses[0] : "__several";

  return (
    <div data-testid="admin-orders">
      <PageHeader
        title="Orders"
        description="Every checkout, paid or not. Refunds are issued in the Razorpay dashboard and recorded here."
        actions={<ExportButton dataset="orders" params={{ ...filters, ...sort.api }} />}
      />
      <OverviewTabs endpoint="/admin/orders" queryKey={["admin", "orders"]} tabs={TABS} value={tabValue} onChange={(status) => setF({ status })} baseParams={base} testId="orders-views" />
      <Card className="mt-4" bodyClassName="p-0">
        <FilterToolbar
          search={<SearchInput value={f.q} onChange={(q) => setF({ q })} placeholder="Student, email or Razorpay id" testId="orders-search" className="sm:w-full" />}
          end={<SortControl options={SORTS} value={sort.value} onChange={(s) => setF({ sort: s === "newest" ? "" : s })} testId="orders-sort" />}
          chips={<ActiveFilters chips={chips} onClearAll={() => setF(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])))} testId="orders-chips" />}
        >
          <FacetFilter label="Status" icon={CircleDot} multiple options={STATUS_OPTIONS} value={statuses} onChange={(v) => setF({ status: joinList(v) })} testId="orders-filter-status" />
          <FacetFilter label="Plan" icon={Layers} options={planOptions} value={f.plan ?? ""} onChange={(plan) => setF({ plan })} testId="orders-filter-plan" emptyLabel="Loading plans…" />
          <DateRangeFilter label="Created" from={f.from} to={f.to} onChange={({ from, to }) => setF({ from, to })} testId="orders-filter-date" />
          <MoreFilters count={panelCount} onClear={() => setF({ billing: "", track: "", bdsYear: "", minAmount: "", maxAmount: "" })} testId="orders-more-filters">
            <FilterGroup label="Billing">
              <ToggleChips label="Billing" options={BILLING_OPTIONS} value={f.billing ?? ""} onChange={(billing) => setF({ billing })} testId="orders-filter-billing" />
            </FilterGroup>
            <FilterGroup label="Student's track">
              <ToggleChips label="Track" options={TRACK_OPTIONS} value={f.track ?? ""} onChange={(track) => setF({ track, ...(track === "mds" ? { bdsYear: "" } : {}) })} testId="orders-filter-track" />
            </FilterGroup>
            {f.track !== "mds" ? (
              <FilterGroup label="Student's BDS year">
                <ToggleChips label="BDS year" multiple options={YEAR_OPTIONS} value={years} onChange={(v) => setF({ bdsYear: joinList(v) })} testId="orders-filter-year" />
              </FilterGroup>
            ) : null}
            <FilterGroup label="Amount">
              <AmountRangeFields min={f.minAmount} max={f.maxAmount} onChange={({ min, max }) => setF({ minAmount: min, maxAmount: max })} testId="orders-filter-amount" />
            </FilterGroup>
          </MoreFilters>
        </FilterToolbar>
        {query.data ? (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-slate-100 px-4 py-2.5 text-[13px] text-slate-500" data-testid="orders-summary">
            <span>
              <span className="font-heading text-base font-semibold text-ink tabular-nums" data-testid="orders-paid-amount">
                {formatINR(query.data.paidAmount)}
              </span>{" "}
              paid across{" "}
              <span className="font-semibold text-ink tabular-nums" data-testid="orders-total">
                {query.data.total.toLocaleString("en-IN")}
              </span>{" "}
              order{query.data.total === 1 ? "" : "s"}
            </span>
            {filtered ? <span className="text-xs text-slate-400">· matching these filters</span> : null}
          </div>
        ) : null}
        <DataTable
          testId="orders-table"
          isLoading={query.isLoading}
          error={query.error}
          onRetry={query.refetch}
          rows={query.data?.items}
          empty={
            <EmptyState
              icon={Receipt}
              title={filtered ? "No orders match these filters" : "No orders yet"}
              description={filtered ? "Try another status, date range or search." : "Every checkout appears here — paid, pending or failed."}
            />
          }
          onRowClick={(row) => navigate(`/admin/orders/${row.id}`)}
          columns={[
            {
              key: "student",
              header: "Student",
              cell: (o) => <PersonCell name={o.student.name} sub={o.student.email} className="max-w-72" />,
            },
            {
              key: "plan",
              header: "Plan",
              cell: (o) => (
                <div className="whitespace-nowrap">
                  <p className="font-medium text-ink">{o.planName}</p>
                  <p className="text-xs text-slate-500 capitalize">{o.billing}</p>
                </div>
              ),
            },
            { key: "amount", header: "Amount", headClassName: "text-right", className: "text-right", cell: (o) => <span className="font-semibold text-ink tabular-nums">{formatINR(o.amount)}</span> },
            { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
            { key: "createdAt", header: "Created", cell: (o) => <span className="whitespace-nowrap text-slate-500">{formatDateTime(o.createdAt)}</span> },
            { key: "paidAt", header: "Paid", cell: (o) => <span className="whitespace-nowrap text-slate-500">{o.paidAt ? formatDateTime(o.paidAt) : "—"}</span> },
          ]}
        />
        <Pagination page={f.page} pageSize={PAGE_SIZE} total={query.data?.total} onPageChange={(page) => setF({ page })} />
      </Card>
    </div>
  );
}
