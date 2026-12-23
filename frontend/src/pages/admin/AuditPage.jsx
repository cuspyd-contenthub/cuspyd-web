import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Boxes, ChevronDown, UserRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/admin/Avatar";
import { Card } from "@/components/admin/Card";
import { DataTable } from "@/components/admin/DataTable";
import { ExportButton } from "@/components/admin/ExportButton";
import { SearchInput, useUrlFilters } from "@/components/admin/FilterBar";
import { ActiveFilters, DateRangeFilter, FacetFilter, FilterToolbar, rangeLabel } from "@/components/admin/filters";
import { can } from "@/components/admin/roles";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Chip } from "@/components/admin/StatusBadge";
import { api, qs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 30;
const ENTITY_OPTIONS = [
  { value: "user", label: "Students & admins" },
  { value: "order", label: "Orders" },
  { value: "plan", label: "Plans" },
  { value: "role", label: "Roles" },
  { value: "settings", label: "Settings" },
  { value: "export", label: "Exports" },
  { value: "course", label: "Courses" },
  { value: "subject", label: "Subjects" },
  { value: "chapter", label: "Chapters" },
  { value: "lesson", label: "Lessons" },
  { value: "file", label: "Files" },
];
const ACTION_TONE = { create: "green", add: "green", grant: "green", delete: "red", remove: "red", revoke: "red", refund: "amber", update: "blue" };
const toneFor = (action) => ACTION_TONE[action.split(".").pop()] ?? "gray";

// "lesson.questions.replace" → "Replaced lesson questions"; unknown verbs fall back gracefully.
const VERBS = {
  create: "Created", update: "Updated", delete: "Deleted", add: "Added", remove: "Removed", grant: "Granted access to",
  revoke: "Revoked access for", refund: "Refunded", reorder: "Reordered", replace: "Replaced", upload: "Uploaded",
  role: "Changed role of", logout_all: "Logged out", suspend: "Suspended", export: "Exported",
};
const NOUNS = { entitlement: "student", "student.logout_all": "student", admin: "admin", content: "content", file: "a PDF", settings: "settings" };
function describe(action) {
  const parts = action.split(".");
  const verb = parts.pop();
  const subject = parts.join(" ");
  if (action === "student.logout_all") return "Logged out a student everywhere";
  if (action === "entitlement.grant") return "Granted a plan";
  if (action === "entitlement.revoke") return "Revoked a plan";
  if (action === "file.upload") return "Uploaded a PDF";
  if (action === "content.reorder") return "Reordered content";
  if (action === "data.export") return "Exported data";
  const noun = NOUNS[parts[0]] ?? subject;
  return `${VERBS[verb] ?? verb[0].toUpperCase() + verb.slice(1)} ${noun}`.trim();
}

/** Link to the admin page for an audited row, when there is one. */
function entityLink(log) {
  if (!log.entityId) return null;
  if (log.entity === "user" && log.action.startsWith("admin.")) return "/admin/admins";
  if (log.entity === "user") return `/admin/students/${log.entityId}`;
  if (log.entity === "order") return `/admin/orders/${log.entityId}`;
  if (log.entity === "course") return `/admin/content/courses/${log.entityId}`;
  if (log.entity === "lesson") return `/admin/content/lessons/${log.entityId}`;
  return null;
}

function JsonBlock({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[11px] font-medium text-slate-500">{label}</p>
      <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200/80 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-700">
        {value == null ? <span className="text-slate-400">—</span> : JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

export function AuditPage() {
  const { user } = useAuth();
  const [f, setF] = useUrlFilters();
  const [open, setOpen] = useState(null);
  const canSeeTeam = can(user, "team.view");
  const admins = useQuery({ queryKey: ["admin", "admins"], queryFn: () => api.get("/admin/admins"), enabled: canSeeTeam, staleTime: 60_000 });
  const adminOptions = (admins.data?.admins ?? []).map((a) => ({ value: a.id, label: a.name || a.email, hint: a.name ? a.email : undefined }));
  const actor = canSeeTeam ? f.actor : "";
  const filters = { action: f.action, entity: f.entity, actor, from: f.from, to: f.to };
  const params = { ...filters, page: f.page, pageSize: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["admin", "audit", params],
    queryFn: () => api.get(`/admin/audit${qs(params)}`),
    placeholderData: keepPreviousData,
  });
  const chips = [
    actor && { key: "actor", label: "Person", value: adminOptions.find((o) => o.value === actor)?.label ?? "Selected admin", onRemove: () => setF({ actor: "" }) },
    f.entity && { key: "entity", label: "Area", value: ENTITY_OPTIONS.find((o) => o.value === f.entity)?.label ?? f.entity, onRemove: () => setF({ entity: "" }) },
    (f.from || f.to) && { key: "date", label: "When", value: rangeLabel(f.from, f.to), onRemove: () => setF({ from: "", to: "" }) },
    f.action && { key: "action", label: "Action", value: `“${f.action}”`, onRemove: () => setF({ action: "" }) },
  ].filter(Boolean);

  return (
    <div data-testid="admin-audit">
      <PageHeader
        title="Audit log"
        description="Every change made in the admin portal: who did it, when, and what it looked like before and after."
        actions={<ExportButton dataset="audit" params={filters} />}
      />
      <Card bodyClassName="p-0">
        <FilterToolbar
          search={<SearchInput value={f.action} onChange={(action) => setF({ action })} placeholder="Filter by action, e.g. grant" testId="audit-filter-action" className="sm:w-full" />}
          end={
            query.data ? (
              <span className="text-xs text-slate-500 tabular-nums" data-testid="audit-total">
                {query.data.total.toLocaleString("en-IN")} entr{query.data.total === 1 ? "y" : "ies"}
              </span>
            ) : null
          }
          chips={<ActiveFilters chips={chips} onClearAll={() => setF({ action: "", entity: "", actor: "", from: "", to: "" })} testId="audit-chips" />}
        >
          {canSeeTeam ? (
            <FacetFilter label="Person" icon={UserRound} options={adminOptions} value={actor ?? ""} onChange={(v) => setF({ actor: v })} testId="audit-filter-actor" emptyLabel={admins.isLoading ? "Loading team…" : "No admins found."} />
          ) : null}
          <FacetFilter label="Area" icon={Boxes} options={ENTITY_OPTIONS} value={f.entity ?? ""} onChange={(entity) => setF({ entity })} testId="audit-filter-entity" />
          <DateRangeFilter label="When" from={f.from} to={f.to} onChange={({ from, to }) => setF({ from, to })} testId="audit-filter-date" />
        </FilterToolbar>
        <DataTable
          testId="audit-table"
          isLoading={query.isLoading}
          error={query.error}
          onRetry={query.refetch}
          rows={query.data?.items}
          empty="No audit entries match these filters."
          onRowClick={(row) => setOpen((o) => (o === row.id ? null : row.id))}
          isExpanded={(row) => row.id === open}
          renderExpanded={(row) => (
            <div className="grid gap-3 md:grid-cols-2" data-testid="audit-diff">
              <p className="text-xs text-slate-500 md:col-span-2">
                Event code <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200">{row.action}</code>
              </p>
              <JsonBlock label="Before" value={row.before} />
              <JsonBlock label="After" value={row.after} />
            </div>
          )}
          columns={[
            { key: "createdAt", header: "When", cell: (l) => <span className="whitespace-nowrap text-slate-500">{formatDateTime(l.createdAt)}</span> },
            {
              key: "actor",
              header: "Who",
              cell: (l) => (
                <div className="flex min-w-0 max-w-64 items-center gap-3">
                  <Avatar name={l.actor?.name ?? "System"} size="sm" />
                  <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{l.actor?.name ?? "System"}</p>
                  {l.actor?.email ? <p className="truncate text-xs text-slate-500">{l.actor.email}</p> : null}
                  </div>
                </div>
              ),
            },
            {
              key: "action",
              header: "Action",
              cell: (l) => (
                <span className="flex items-center gap-2 whitespace-nowrap" title={l.action}>
                  <Chip tone={toneFor(l.action)} dot>
                    {describe(l.action)}
                  </Chip>
                </span>
              ),
            },
            {
              key: "entity",
              header: "Entity",
              cell: (l) => {
                const to = entityLink(l);
                const id = l.entityId ? (l.entityId.length > 12 ? `${l.entityId.slice(0, 8)}…` : l.entityId) : "";
                return (
                  <span className="tabular-nums text-xs whitespace-nowrap">
                    {l.entity}
                    {id ? (
                      <>
                        {" / "}
                        {to ? (
                          <Link to={to} onClick={(e) => e.stopPropagation()} className="text-brand hover:underline" title={l.entityId} data-testid="audit-entity-link">
                            {id}
                          </Link>
                        ) : (
                          <span title={l.entityId}>{id}</span>
                        )}
                      </>
                    ) : null}
                  </span>
                );
              },
            },
            {
              key: "expand",
              header: "",
              className: "text-right",
              cell: (l) => (
                <ChevronDown className={cn("ml-auto size-4 text-slate-400 transition-transform", open === l.id && "rotate-180 text-brand")} aria-label={open === l.id ? "Hide details" : "Show details"} />
              ),
            },
          ]}
        />
        <Pagination page={f.page} pageSize={PAGE_SIZE} total={query.data?.total} onPageChange={(page) => setF({ page })} />
      </Card>
    </div>
  );
}
