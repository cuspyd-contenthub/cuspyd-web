import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./QueryState";

/**
 * Simple table with loading / error / empty states.
 * - columns: [{ key, header, cell: (row) => node, className?, headClassName? }]
 * - rows, getRowKey(row), isLoading, error, onRetry
 * - empty: string (title) or an <EmptyState/> node shown when rows is empty
 * - onRowClick(row)? makes rows clickable (also on Enter)
 * - renderExpanded(row)? + isExpanded(row)? renders a full-width row under it
 * - testId: base data-testid (rows get `${testId}-row`)
 * - minWidth: table min width in px before it scrolls sideways (default 640)
 */
export function DataTable({
  columns,
  rows,
  getRowKey = (row) => row.id,
  isLoading,
  error,
  onRetry,
  empty = "Nothing here yet.",
  onRowClick,
  renderExpanded,
  isExpanded,
  testId = "data-table",
  skeletonRows = 6,
  minWidth = 640,
}) {
  if (error) {
    return (
      <div className="p-4">
        <ErrorState error={error} onRetry={onRetry} />
      </div>
    );
  }
  return (
    <div className="w-full overflow-x-auto" data-testid={testId}>
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-slate-200/80 bg-slate-50/80">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn("sticky top-0 px-4 py-2.5 text-left text-xs font-medium text-slate-500 whitespace-nowrap", c.headClassName)}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading
            ? Array.from({ length: skeletonRows }, (_, i) => (
                <tr key={i} className="border-b border-slate-100 last:border-0" data-testid={`${testId}-skeleton`}>
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3.5">
                      <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))
            : rows?.map((row) => {
                const key = getRowKey(row);
                const expanded = isExpanded?.(row);
                return (
                  <Fragment key={key}>
                    <tr
                      className={cn(
                        "border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50/70",
                        onRowClick && "cursor-pointer focus-visible:bg-blue-50/60 focus-visible:outline-none",
                        expanded && "bg-slate-50",
                      )}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      onKeyDown={onRowClick ? (e) => e.key === "Enter" && onRowClick(row) : undefined}
                      tabIndex={onRowClick ? 0 : undefined}
                      data-testid={`${testId}-row`}
                    >
                      {columns.map((c) => (
                        <td key={c.key} className={cn("px-4 py-3 align-middle text-slate-700 tabular-nums", c.className)}>
                          {c.cell ? c.cell(row) : row[c.key]}
                        </td>
                      ))}
                    </tr>
                    {expanded && renderExpanded ? (
                      <tr className="border-b border-slate-100 bg-slate-50/60">
                        <td colSpan={columns.length} className="px-4 py-4">
                          {renderExpanded(row)}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
        </tbody>
      </table>
      {!isLoading && rows && rows.length === 0 ? (
        <div data-testid={`${testId}-empty`}>{typeof empty === "string" ? <EmptyState title={empty} /> : empty}</div>
      ) : null}
    </div>
  );
}
