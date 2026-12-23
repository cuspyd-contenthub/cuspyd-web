import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { cn } from "@/lib/utils";
import { NativeSelect } from "./FormField";

/** Row of filters above a table. Children: <SearchInput/>, <FilterSelect/>, date inputs, buttons. */
export function FilterBar({ children, className }) {
  return (
    <div className={cn("flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center", className)} data-testid="filter-bar">
      {children}
    </div>
  );
}

/** Debounced search box. Props: value, onChange(value) (called 300 ms after typing stops), placeholder, testId. */
export function SearchInput({ value, onChange, placeholder = "Search…", testId = "filter-search", className }) {
  const [text, setText] = useState(value ?? "");
  // Always call the latest onChange: an older one would write back stale URL filters.
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => setText(value ?? ""), [value]);
  useEffect(() => {
    if (text === (value ?? "")) return undefined;
    const t = setTimeout(() => latest.current(text), 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cn("relative sm:w-72", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-sm text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 [&::-webkit-search-cancel-button]:hidden"
        data-testid={testId}
      />
      {text ? (
        <button
          type="button"
          onClick={() => {
            setText("");
            onChange("");
          }}
          className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Clear search"
          data-testid={`${testId}-clear`}
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/** Labelled select for a filter. Props: label (sr-only + first "All" option text), value, onChange, options [{value,label}], testId. */
export function FilterSelect({ label, value, onChange, options, testId, allLabel }) {
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      onChange={onChange}
      options={[{ value: "", label: allLabel ?? `All ${label.toLowerCase()}` }, ...options]}
      className="sm:w-auto"
      data-testid={testId}
    />
  );
}

/**
 * Filters kept in the URL (?q=…&page=2) so they survive reloads and back/forward.
 * Returns [values, set(patch)] — setting any filter other than `page` resets page to 1.
 */
export function useUrlFilters(defaults = {}) {
  const [params, setParams] = useSearchParams();
  const values = { ...defaults };
  for (const [k, v] of params.entries()) values[k] = v;
  values.page = Number(values.page) || 1;
  const set = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === "" || v == null) next.delete(k);
          else next.set(k, String(v));
        }
        if (!("page" in patch)) next.delete("page");
        if (next.get("page") === "1") next.delete("page");
        return next;
      },
      { replace: true },
    );
  return [values, set];
}
