import { ChevronLeft, ChevronRight, Download, LoaderCircle } from "lucide-react";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const A4_RATIO = 841.92 / 595.2;
const NAV_BTN =
  "grid size-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95 disabled:pointer-events-none disabled:opacity-40";

/** Page-by-page PDF viewer for notes lessons, styled like the landing NotesFlipDemo. */
export function NotesViewer({ fileUrl, title }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [doc, setDoc] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [page, setPage] = useState(1);
  const [width, setWidth] = useState(0);
  const [rendering, setRendering] = useState(true);
  const [ratio, setRatio] = useState(A4_RATIO);

  // Open the document (the session cookie rides along with withCredentials).
  useEffect(() => {
    if (!fileUrl) return;
    setDoc(null);
    setLoadError(null);
    setPage(1);
    let active = true;
    const task = getDocument({ url: fileUrl, withCredentials: true });
    task.promise.then(
      (pdf) => active && setDoc(pdf),
      (err) => active && setLoadError(err),
    );
    return () => {
      active = false;
      task.destroy();
    };
  }, [fileUrl]);

  // Fit-width: track the container's width.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Render the current page whenever it or the width changes.
  useEffect(() => {
    if (!doc || !width || !canvasRef.current) return;
    let cancelled = false;
    let renderTask = null;
    setRendering(true);
    (async () => {
      const pdfPage = await doc.getPage(page);
      if (cancelled) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = pdfPage.getViewport({ scale: (width * dpr) / base.width });
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      setRatio(base.height / base.width);
      renderTask = pdfPage.render({ canvasContext: canvas.getContext("2d"), viewport });
      await renderTask.promise;
      if (!cancelled) setRendering(false);
    })().catch((err) => {
      if (!cancelled && err?.name !== "RenderingCancelledException") {
        setLoadError(err);
      }
    });
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [doc, page, width]);

  const pageCount = doc?.numPages ?? 0;
  const go = useCallback((step) => setPage((p) => Math.min(Math.max(1, p + step), pageCount || 1)), [pageCount]);

  // Keyboard arrows flip pages (unless the user is typing somewhere).
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  if (!fileUrl) {
    return <p className="rounded-2xl bg-sky p-6 text-center text-sm text-slate-500">These notes haven't been uploaded yet.</p>;
  }

  return (
    <div data-testid="notes-viewer">
      <div className="mx-auto max-w-[720px]">
        <div className="relative select-none">
          <div className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-md">
            <div ref={wrapRef} className="relative w-full" style={{ aspectRatio: `1 / ${ratio}` }}>
              <canvas
                ref={canvasRef}
                key={page}
                className={cn("absolute inset-0 size-full", !rendering && "animate-pop-in")}
                data-testid="notes-canvas"
                aria-label={`${title}, page ${page} of ${pageCount}`}
                role="img"
              />
              {loadError ? (
                <div className="absolute inset-0 grid place-items-center bg-sky p-6 text-center text-sm text-slate-600" data-testid="notes-error">
                  We couldn't open these notes. Refresh the page to try again.
                </div>
              ) : rendering ? (
                <div className="absolute inset-0 grid place-items-center bg-sky/70 text-sm text-slate-500">
                  <span className="flex items-center gap-2">
                    <LoaderCircle className="size-4 animate-spin" /> Loading page {page}…
                  </span>
                </div>
              ) : null}
            </div>
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 size-10 rounded-tl-2xl bg-gradient-to-tl from-slate-200 to-white shadow-[-3px_-3px_8px_rgba(0,0,0,0.08)]"
          />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" onClick={() => go(-1)} disabled={page <= 1} data-testid="notes-prev-button" aria-label="Previous page" className={NAV_BTN}>
            <ChevronLeft className="size-5" />
          </button>
          <div className="text-center">
            <p className="tabular-nums text-sm font-semibold text-muted-foreground" data-testid="notes-counter">
              {pageCount ? `${page} / ${pageCount}` : "– / –"}
            </p>
            <p className="hidden text-xs text-slate-500 sm:block">Use ← → to turn pages</p>
          </div>
          <button type="button" onClick={() => go(1)} disabled={!pageCount || page >= pageCount} data-testid="notes-next-button" aria-label="Next page" className={NAV_BTN}>
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="mt-3 text-center">
          <a href={fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline" data-testid="notes-open-pdf">
            <Download className="size-3.5" /> Open the PDF
          </a>
        </div>
      </div>
    </div>
  );
}
