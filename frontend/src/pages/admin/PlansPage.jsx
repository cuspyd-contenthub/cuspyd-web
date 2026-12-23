import { useQuery } from "@tanstack/react-query";
import { Check, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/admin/Card";
import { ErrorState } from "@/components/admin/QueryState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Chip, StatusBadge } from "@/components/admin/StatusBadge";
import { btn } from "@/components/admin/buttons";
import { PlanDialog } from "@/components/admin/plans/PlanDialog";
import { coverageSummary } from "@/components/admin/plans/planText";
import { api } from "@/lib/api";
import { LESSON_TYPE_LABELS, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PlansPage() {
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, plan = edit
  const query = useQuery({ queryKey: ["admin", "plans"], queryFn: async () => (await api.get("/admin/plans")).plans });

  return (
    <div data-testid="admin-plans">
      <PageHeader
        title="Plans"
        description="What students can buy. Prices and bullets show on the landing page and in checkout as soon as you save."
        actions={
          <button type="button" className={btn.primary} onClick={() => setEditing(null)} data-testid="plans-new">
            <Plus /> New plan
          </button>
        }
      />
      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="plans-table">
          {query.data.map((plan) => (
            <PlanCard key={plan.id} plan={plan} onEdit={() => setEditing(plan)} />
          ))}
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="flex min-h-80 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 text-sm font-medium text-slate-500 transition-colors hover:border-brand/40 hover:bg-blue-50/40 hover:text-brand"
          >
            <span className="grid size-10 place-items-center rounded-full bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-200">
              <Plus className="size-5" />
            </span>
            New plan
          </button>
        </div>
      )}
      <PlanDialog plan={editing ?? null} open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} />
    </div>
  );
}

const ALL_TYPES = 5;
const savingPct = (p) => Math.round((1 - p.priceAnnual / (p.priceMonthly * 12)) * 100);

function PlanCard({ plan, onEdit }) {
  return (
    <Card
      className={cn("relative flex flex-col", !plan.active && "opacity-70", plan.popular && "ring-2 ring-brand/30")}
      bodyClassName="flex flex-1 flex-col p-5"
      data-testid="plans-table-row"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="font-heading text-[17px] font-semibold text-ink">{plan.name}</h3>
            {plan.popular ? <Chip tone="blue">Most popular</Chip> : null}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">{plan.blurb || coverageSummary(plan)}</p>
        </div>
        <StatusBadge status={plan.active ? "active" : "inactive"} label={plan.active ? "On sale" : "Hidden"} />
      </div>

      <div className="mt-5 flex items-end gap-4 border-y border-slate-100 py-4">
        <div>
          <p className="font-heading text-3xl leading-none font-semibold tracking-tight text-ink tabular-nums">{formatINR(plan.priceAnnual)}</p>
          <p className="mt-1 text-xs text-slate-500">per year</p>
        </div>
        <div className="pb-0.5">
          <p className="text-base font-semibold text-slate-700 tabular-nums">{formatINR(plan.priceMonthly)}</p>
          <p className="mt-0.5 text-xs text-slate-500">per month</p>
        </div>
        {savingPct(plan) > 0 ? (
          <span className="mb-0.5 ml-auto rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">Annual saves {savingPct(plan)}%</span>
        ) : null}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Covers</dt>
          <dd className="mt-0.5 font-medium text-ink">{coverageSummary(plan)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Unlocks</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {plan.unlocks.length === ALL_TYPES ? "Every lesson type" : plan.unlocks.map((t) => LESSON_TYPE_LABELS[t] ?? t).join(", ")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Sold</dt>
          <dd className="mt-0.5 font-medium text-ink tabular-nums">{plan.sold.toLocaleString("en-IN")} paid orders</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">URL slug</dt>
          <dd className="mt-0.5 truncate font-mono text-xs text-slate-600">{plan.slug}</dd>
        </div>
      </dl>

      {plan.features?.length ? (
        <ul className="mt-4 flex flex-col gap-1.5 text-sm text-slate-600">
          {plan.features.slice(0, 4).map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
              {f}
            </li>
          ))}
          {plan.features.length > 4 ? <li className="pl-5.5 text-xs text-slate-400">+{plan.features.length - 4} more</li> : null}
        </ul>
      ) : null}

      <div className="mt-auto flex justify-end pt-5">
        <button type="button" className={btn.secondary} onClick={onEdit} data-testid="plan-edit">
          <Pencil /> Edit plan
        </button>
      </div>
    </Card>
  );
}
