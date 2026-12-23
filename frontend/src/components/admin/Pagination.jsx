import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn } from "./buttons";

/** "1–25 of 140" + prev/next. Props: page (1-based), pageSize, total, onPageChange(page). Hidden when total is 0. */
export function Pagination({ page, pageSize, total, onPageChange }) {
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5" data-testid="pagination">
      <p className="text-[13px] text-slate-500 tabular-nums">
        Showing <span className="font-medium text-slate-700">{from.toLocaleString("en-IN")}–{to.toLocaleString("en-IN")}</span> of{" "}
        <span className="font-medium text-slate-700">{total.toLocaleString("en-IN")}</span>
      </p>
      <div className="flex items-center gap-1">
        <span className="mr-2 text-[13px] text-slate-500 tabular-nums">
          Page {page} of {pages}
        </span>
        <button type="button" className={cn(btn.secondary, "size-8 px-0")} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page" data-testid="pagination-prev">
          <ChevronLeft />
        </button>
        <button type="button" className={cn(btn.secondary, "size-8 px-0")} disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page" data-testid="pagination-next">
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
