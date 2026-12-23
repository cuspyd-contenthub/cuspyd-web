import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { usePageCrumbs } from "./crumbs";
import { pageTitle } from "./styles";

/**
 * Page title row. Props: title, description?, actions? (node, right-aligned),
 * back? ({ to, label }) for a "← Back" link above the title, meta? (chips under the title),
 * crumbs? ([{ label, to? }]) shown in the top bar.
 */
export function PageHeader({ title, description, actions, back, meta, crumbs, children }) {
  usePageCrumbs(crumbs);
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between" data-testid="page-header">
      <div className="min-w-0">
        {back ? (
          <Link
            to={back.to}
            className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-brand"
            data-testid="page-back-link"
          >
            <ArrowLeft className="size-3.5" /> {back.label}
          </Link>
        ) : null}
        <h1 className={`${pageTitle} truncate`} data-testid="page-title">
          {title}
        </h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p> : null}
        {meta ? <div className="mt-2 flex flex-wrap items-center gap-1.5">{meta}</div> : null}
        {children}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
