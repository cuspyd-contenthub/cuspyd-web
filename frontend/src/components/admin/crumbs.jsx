import { createContext, useContext, useEffect } from "react";

/** Breadcrumbs shown in the admin top bar. Pages set them; AdminLayout renders them. */
export const CrumbsContext = createContext({ setCrumbs: () => {} });

/**
 * Set the top-bar trail for this page, e.g.
 * usePageCrumbs([{ label: "Content", to: "/admin/content" }, { label: course.title }]).
 * Pass a stable key (the labels) so it only updates when they change.
 */
export function usePageCrumbs(crumbs) {
  const { setCrumbs } = useContext(CrumbsContext);
  const key = crumbs ? JSON.stringify(crumbs.map((c) => [c.label, c.to])) : "";
  useEffect(() => {
    if (!crumbs) return undefined;
    setCrumbs(crumbs);
    return () => setCrumbs(null);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
