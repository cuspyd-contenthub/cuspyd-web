import { useQueries } from "@tanstack/react-query";
import { api, qs } from "@/lib/api";
import { cn } from "@/lib/utils";
import { surface } from "./styles";

/**
 * Totals strip that doubles as the page's main filter (Stripe-style).
 * tabs: [{ value, label, params: {…extra query params}, tone?: "green"|"amber"|"red"|"blue"|"gray", hint? }]
 * The count for each tab is fetched from `endpoint` with pageSize=1 (only `total` is used).
 * baseParams: filters that apply to every tab (e.g. search, track) so counts stay in sync.
 */
export function OverviewTabs({ endpoint, queryKey, tabs, value, onChange, baseParams = {}, testId = "overview-tabs" }) {
  const results = useQueries({
    queries: tabs.map((tab) => {
      const params = { ...baseParams, ...tab.params, page: 1, pageSize: 1 };
      return {
        queryKey: [...queryKey, "count", params],
        queryFn: () => api.get(`${endpoint}${qs(params)}`),
        staleTime: 15_000,
      };
    }),
  });

  return (
    <div
      className={cn("grid overflow-x-auto [scrollbar-width:none]", surface)}
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(9.5rem, 1fr))` }}
      role="tablist"
      data-testid={testId}
    >
      {tabs.map((tab, i) => {
        const active = (value ?? "") === tab.value;
        const total = results[i].data?.total;
        return (
          <button
            key={tab.value || "all"}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            data-testid={`${testId}-${tab.value || "all"}`}
            className={cn(
              "relative flex min-w-0 flex-col items-start gap-1 border-l border-slate-100 px-4 py-3.5 text-left transition-colors first:border-l-0 sm:px-5",
              active ? "bg-blue-50/50" : "hover:bg-slate-50",
            )}
          >
            {active ? <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-brand" /> : null}
            <span className={cn("flex items-center gap-1.5 truncate text-[13px] font-medium", active ? "text-brand" : "text-slate-500")}>
              {tab.tone ? <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[tab.tone])} /> : null}
              {tab.label}
            </span>
            <span className="font-heading text-2xl leading-none font-semibold tracking-tight text-ink tabular-nums">
              {total === undefined ? <span className="inline-block h-6 w-10 animate-pulse rounded bg-slate-100 align-middle" /> : total.toLocaleString("en-IN")}
            </span>
            {tab.hint ? <span className="hidden truncate text-xs text-slate-400 sm:block">{tab.hint}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

const DOT = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-rose-500",
  blue: "bg-brand",
  violet: "bg-violet-500",
  gray: "bg-slate-300",
};
