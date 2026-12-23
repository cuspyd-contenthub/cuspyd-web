import { useQuery } from "@tanstack/react-query";
import { BookOpen, CornerDownLeft, LoaderCircle, Search, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { api, qs } from "@/lib/api";
import { trackLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { can } from "./roles";

/** ⌘K / Ctrl+K palette: jump to any admin page, find a student, or open a course. */
export function CommandPalette({ open, onOpenChange, user, pages }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 200);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    if (!open) {
      setQuery("");
      setTerm("");
    }
  }, [open]);

  const students = useQuery({
    queryKey: ["admin-palette-students", term],
    queryFn: () => api.get(`/admin/students${qs({ q: term, pageSize: 5 })}`),
    enabled: open && term.length >= 2 && can(user, "students"),
    staleTime: 30_000,
  });
  const courses = useQuery({
    queryKey: ["admin-content", "courses"],
    queryFn: () => api.get("/admin/content/courses"),
    enabled: open && can(user, "content"),
    staleTime: 60_000,
  });

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (text) => !q || text.toLowerCase().includes(q);
    const out = [];
    const pageItems = pages.filter((p) => match(p.label)).map((p) => ({ id: p.to, icon: p.icon, label: p.label, hint: p.group, to: p.to }));
    if (pageItems.length) out.push({ heading: "Go to", items: pageItems });
    const courseItems = (courses.data?.courses ?? [])
      .filter((c) => q && match(`${c.title} ${c.slug}`))
      .slice(0, 5)
      .map((c) => ({ id: `course-${c.id}`, icon: BookOpen, label: c.title, hint: "Course", to: `/admin/content/courses/${c.id}` }));
    if (courseItems.length) out.push({ heading: "Courses", items: courseItems });
    const studentItems = (term.length >= 2 ? (students.data?.items ?? []) : []).map((s) => ({
      id: `student-${s.id}`,
      icon: UserRound,
      label: s.name,
      hint: `${s.email} · ${trackLabel(s)}`,
      to: `/admin/students/${s.id}`,
    }));
    if (studentItems.length) out.push({ heading: "Students", items: studentItems });
    return out;
  }, [query, term, pages, courses.data, students.data]);

  const flat = groups.flatMap((g) => g.items);
  useEffect(() => setActive(0), [query, flat.length]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (item) => {
    if (!item) return;
    onOpenChange(false);
    navigate(item.to);
  };

  let index = -1;
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-slate-900/20 backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          className="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0"
          data-testid="command-palette"
        >
          <DialogPrimitive.Title className="sr-only">Search the admin</DialogPrimitive.Title>
          <div className="flex items-center gap-3 border-b border-slate-100 px-4">
            <Search className="size-4 shrink-0 text-slate-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, flat.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  go(flat[active]);
                }
              }}
              placeholder={can(user, "students") ? "Search pages, students, courses…" : "Search pages and courses…"}
              className="h-13 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-slate-400"
              data-testid="command-input"
              aria-label="Search"
            />
            {students.isFetching ? <LoaderCircle className="size-4 shrink-0 animate-spin text-slate-400" /> : null}
          </div>
          <div ref={listRef} className="max-h-[min(60vh,420px)] overflow-y-auto p-2" role="listbox">
            {groups.length === 0 ? (
              <p className="px-3 py-10 text-center text-sm text-slate-500">
                {term.length >= 2 && students.isFetching ? "Searching…" : "No matches."}
              </p>
            ) : (
              groups.map((group) => (
                <div key={group.heading} className="mb-1 last:mb-0">
                  <p className="px-3 pt-2 pb-1 text-xs font-medium text-slate-400">{group.heading}</p>
                  {group.items.map((item) => {
                    index += 1;
                    const i = index;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={i === active}
                        data-index={i}
                        onMouseMove={() => setActive(i)}
                        onClick={() => go(item)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
                          i === active ? "bg-blue-50 text-brand" : "text-slate-700",
                        )}
                        data-testid="command-item"
                      >
                        <Icon className={cn("size-4 shrink-0", i === active ? "text-brand" : "text-slate-400")} />
                        <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                        <span className="max-w-[50%] truncate text-xs text-slate-400">{item.hint}</span>
                        {i === active ? <CornerDownLeft className="size-3.5 shrink-0 text-brand/70" /> : null}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
          <div className="flex items-center gap-4 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-xs text-slate-500">
            <span>
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
            </span>
            <span>
              <Kbd>↵</Kbd> to open
            </span>
            <span>
              <Kbd>esc</Kbd> to close
            </span>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Kbd({ children }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded border border-slate-200 bg-white px-1 font-sans text-[11px] font-medium text-slate-500 shadow-[0_1px_0_rgba(15,23,42,0.06)]">
      {children}
    </kbd>
  );
}
