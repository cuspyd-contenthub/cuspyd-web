import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { cn } from "@/lib/utils";

const HANDBOOK_URL = "/media/Dental_Materials_Science_Handbook.pdf";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

let pdfDocPromise = null;

// Lazily opens the handbook PDF once and shares the loading task.
function loadHandbook() {
  pdfDocPromise ||= getDocument({
    url: HANDBOOK_URL,
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: 262144,
  }).promise;
  return pdfDocPromise;
}

// Renders one PDF page to a JPEG data URL at the given CSS width (capped at 2x DPR).
async function renderPageToDataUrl(pageNumber, width) {
  const pdf = await loadHandbook();
  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({
    scale: 1,
  });
  const scale =
    (width * Math.min(window.devicePixelRatio || 1, 2)) / baseViewport.width;
  const viewport = page.getViewport({
    scale,
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const context = canvas.getContext("2d");
  if (!context) throw Error("Canvas not supported");
  await page.render({
    canvasContext: context,
    viewport,
  }).promise;
  return canvas.toDataURL("image/jpeg", 0.88);
}

const A4_RATIO = 841.92 / 595.2;

export function usePdfPageImage(page, width = 560) {
  return useQuery({
    queryKey: ["notes-pdf-page", page, width],
    queryFn: () => renderPageToDataUrl(page, width),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}

export function PdfPage({ page, width = 560, className, alt }) {
  const { data: imageUrl, isError } = usePdfPageImage(page, width);
  return (
    <div
      className={cn("relative w-full overflow-hidden bg-white", className)}
      style={{
        aspectRatio: `1 / ${A4_RATIO}`,
      }}
      data-testid={`pdf-page-${page}`}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={alt}
          className="h-full w-full object-cover"
          draggable={false}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-sky text-sm text-slate-500">
          {isError ? (
            "Couldn't load this page — please refresh."
          ) : (
            <span className="flex items-center gap-2">
              <LoaderCircle className="size-4 animate-spin" />
              {" Loading page "}
              {page}…
            </span>
          )}
        </div>
      )}
    </div>
  );
}
