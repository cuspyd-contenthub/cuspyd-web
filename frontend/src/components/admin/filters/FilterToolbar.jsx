import { cn } from "@/lib/utils";

/**
 * Filter row above a table: search on the left, inline filters, then `end` (sort, totals)
 * pushed right. `chips` (an <ActiveFilters/>) renders as a second row.
 */
export function FilterToolbar({ search, children, end, chips, className, testId = "filter-bar" }) {
  return (
    <div data-testid={testId}>
      <div className={cn("flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3", className)}>
        {search ? <div className="w-full sm:w-64 lg:w-72 [&>div]:w-full">{search}</div> : null}
        <div className="contents">{children}</div>
        {end ? <div className="ml-auto flex items-center gap-2">{end}</div> : null}
      </div>
      {chips}
    </div>
  );
}
