import { useQuery } from "@tanstack/react-query";
import { FileText, LoaderCircle, UploadCloud } from "lucide-react";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatBytes } from "./shared";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const MAX_MB = 50;

/** POST a PDF to /admin/content/files with upload progress (fetch can't report it). */
export function uploadPdf(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/admin/content/files`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let body = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON error page */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body.file);
      else reject(new ApiError(xhr.status, body));
    };
    xhr.onerror = () => reject(new TypeError("Network error"));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

/** Drag-and-drop / browse PDF picker that uploads immediately and reports the stored file. */
export function PdfDropzone({ onUploaded, compact = false, testid = "pdf-dropzone" }) {
  const inputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState(null); // null | 0..1
  const [name, setName] = useState("");
  const [error, setError] = useState(null);

  const start = async (file) => {
    if (!file) return;
    setError(null);
    if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files can be uploaded.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`PDFs can be up to ${MAX_MB} MB — this one is ${formatBytes(file.size)}.`);
      return;
    }
    setName(file.name);
    setProgress(0);
    try {
      const stored = await uploadPdf(file, setProgress);
      onUploaded(stored);
    } catch (err) {
      setError(err instanceof TypeError ? "Upload failed — check your connection." : err.message);
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const busy = progress !== null;
  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a PDF"
        aria-busy={busy}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (!busy) start(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 text-center transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          compact ? "py-5" : "py-10",
          drag ? "border-brand bg-coral-soft" : "border-blue-200 bg-slate-50 hover:border-brand",
          busy && "cursor-default",
        )}
        data-testid={testid}
      >
        {busy ? (
          <>
            <LoaderCircle className="size-7 animate-spin text-brand" />
            <p className="max-w-full truncate text-sm font-bold text-ink">Uploading {name}</p>
            <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-white" aria-hidden>
              <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="tabular-nums text-xs text-slate-500" data-testid="upload-progress">
              {Math.round(progress * 100)}%
            </p>
          </>
        ) : (
          <>
            <UploadCloud className="size-8 text-brand" />
            <p className="text-sm font-bold text-ink">
              Drop a PDF here or <span className="text-brand underline underline-offset-2">browse</span>
            </p>
            <p className="text-xs text-slate-500">PDF only, up to {MAX_MB} MB</p>
          </>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => start(e.target.files?.[0])}
        data-testid={`${testid}-input`}
      />
      {error ? (
        <p className="mt-2 text-xs font-semibold text-rose-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FileSummary({ file }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3" data-testid="pdf-file-summary">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
        <FileText className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">{file.originalName}</p>
        <p className="tabular-nums text-xs text-slate-500">{formatBytes(file.size)}</p>
      </div>
    </div>
  );
}

// Renders the first pages of a stored PDF to images (admins can read any file).
async function renderFirstPages(fileId, count, width) {
  const res = await fetch(`${API_BASE}/files/${fileId}`, { credentials: "include" });
  if (!res.ok) throw new Error(`Couldn't load the PDF (${res.status})`);
  const task = getDocument({ data: new Uint8Array(await res.arrayBuffer()) });
  const pdf = await task.promise;
  const pages = [];
  for (let n = 1; n <= Math.min(count, pdf.numPages); n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (width * Math.min(window.devicePixelRatio || 1, 2)) / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    pages.push(canvas.toDataURL("image/jpeg", 0.85));
  }
  const numPages = pdf.numPages;
  task.destroy();
  return { pages, numPages };
}

export function usePdfPreview(fileId, count = 3) {
  return useQuery({
    queryKey: ["admin-pdf-preview", fileId, count],
    queryFn: () => renderFirstPages(fileId, count, 220),
    enabled: Boolean(fileId),
    staleTime: Infinity,
    retry: 1,
  });
}

export function PdfPreview({ preview }) {
  if (preview.isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-6 text-sm text-slate-500" data-testid="pdf-preview-loading">
        <LoaderCircle className="size-4 animate-spin" /> Rendering preview…
      </div>
    );
  }
  if (preview.isError) {
    return <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-600">{preview.error.message}</p>;
  }
  if (!preview.data) return null;
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="pdf-preview">
        {preview.data.pages.map((src, i) => (
          <figure key={i} className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <img src={src} alt={`Page ${i + 1}`} className="w-full" />
            <figcaption className="border-t border-slate-100 py-1 text-center tabular-nums text-[11px] text-slate-500">p. {i + 1}</figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-2 tabular-nums text-xs text-slate-500">{preview.data.numPages} pages in this PDF</p>
    </div>
  );
}
