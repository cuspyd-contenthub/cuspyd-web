import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CircleDot, ExternalLink, LayoutTemplate, MessageSquareQuote } from "lucide-react";
import { Link } from "react-router";
import { btn } from "@/components/admin/buttons";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState } from "@/components/admin/QueryState";
import { Chip } from "@/components/admin/StatusBadge";
import { surface } from "@/components/admin/styles";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Admin → Website → Content: every editable section of the home page. */
export function WebsiteContentPage() {
  const query = useQuery({ queryKey: ["admin", "website", "sections"], queryFn: () => api.get("/admin/website/sections") });
  const sections = query.data?.sections ?? [];
  const saved = query.data?.saved ?? {};

  return (
    <div data-testid="admin-website-content">
      <PageHeader
        crumbs={[{ label: "Website" }, { label: "Content" }]}
        title="Website content"
        description="Edit the text, numbers, links, images and QR code on the home page. Anything you haven't changed uses the built-in content."
        actions={
          <a href="/" target="_blank" rel="noreferrer" className={btn.secondary}>
            <ExternalLink /> Open website
          </a>
        }
      />
      {query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {query.isLoading
            ? [0, 1, 2, 3, 4, 5].map((i) => <li key={i} className="h-32 animate-pulse rounded-xl bg-slate-100" />)
            : sections.map((s) => {
                const info = saved[s.key];
                return (
                  <li key={s.key}>
                    <Link to={`/admin/website/content/${s.key}`} className={cn(surface, "group flex h-full flex-col p-4 transition-shadow hover:shadow-md")} data-testid={`website-section-${s.key}`}>
                      <div className="flex items-start gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-brand">
                          <LayoutTemplate className="size-[18px]" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink group-hover:text-brand">{s.label}</p>
                          <p className="mt-0.5 line-clamp-2 text-[13px] text-slate-500">{s.description}</p>
                        </div>
                        <ArrowRight className="size-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                      </div>
                      <div className="mt-auto pt-4">
                        {info ? (
                          <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <Chip tone="green" dot>
                              Customised
                            </Chip>
                            {info.updatedBy ? `by ${info.updatedBy} · ` : ""}
                            {formatDateTime(info.updatedAt)}
                          </span>
                        ) : (
                          <Chip tone="gray">
                            <CircleDot className="size-3" /> Built-in content
                          </Chip>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
          {!query.isLoading ? (
            <li>
              <Link to="/admin/website/testimonials" className={cn(surface, "group flex h-full flex-col p-4 transition-shadow hover:shadow-md")}>
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-600">
                    <MessageSquareQuote className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink group-hover:text-brand">What students say</p>
                    <p className="mt-0.5 text-[13px] text-slate-500">Testimonials with photos, in their own editor.</p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-slate-300 group-hover:text-brand" />
                </div>
              </Link>
            </li>
          ) : null}
        </ul>
      )}
    </div>
  );
}
