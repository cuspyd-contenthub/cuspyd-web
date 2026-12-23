import { useEffect } from "react";
import { useLocation } from "react-router";

/** Scroll to the top on page changes (but leave in-page #anchors alone). */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
