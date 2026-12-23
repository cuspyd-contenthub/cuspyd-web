import { ChevronLeft, ChevronRight, Hand } from "lucide-react";
import { useState } from "react";
import { PdfPage } from "@/components/PdfPage";
import { cn } from "@/lib/utils";

const HANDBOOK_PAGES = [
  {
    page: 1,
    title: "Dental Materials Handbook — cover",
  },
  {
    page: 8,
    title: "Atomic structure and bonding",
  },
  {
    page: 21,
    title: "Zinc phosphate cement",
  },
  {
    page: 24,
    title: "Glass ionomer cements",
  },
  {
    page: 32,
    title: "Cement comparison & chapter takeaways",
  },
  {
    page: 35,
    title: "Amalgam: the gamma-2 phase",
  },
];

const FLIP_MS = 650;

// Handbook page viewer with a 3D page-turn animation.
export function NotesFlipDemo() {
  const [pageIndex, setPageIndex] = useState(0);
  const [flipping, setFlipping] = useState(false);
  const pageCount = HANDBOOK_PAGES.length;
  const currentPage = HANDBOOK_PAGES[pageIndex];
  const nextPage = HANDBOOK_PAGES[(pageIndex + 1) % pageCount];

  // Play the page-turn animation, then advance once it has finished.
  const flipForward = () => {
    if (flipping) return;
    setFlipping(true);
    window.setTimeout(() => {
      setPageIndex((index) => (index + 1) % pageCount);
      setFlipping(false);
    }, FLIP_MS);
  };

  return (
    <div>
      <div className="mx-auto max-w-[460px]">
        <div
          role="button"
          tabIndex={0}
          onClick={flipForward}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              flipForward();
            }
          }}
          aria-label={`Handbook page ${currentPage.page}: ${currentPage.title}. Tap to turn the page.`}
          data-testid="notes-page"
          className="relative cursor-pointer select-none"
          style={{
            perspective: "2600px",
          }}
        >
          <div className="overflow-hidden rounded-xl border border-blue-100 shadow-md">
            <PdfPage
              page={flipping ? nextPage.page : currentPage.page}
              alt={flipping ? nextPage.title : currentPage.title}
            />
          </div>
          {flipping ? (
            <div
              className="preserve-3d absolute inset-0 origin-left"
              style={{
                animation: `page-turn ${FLIP_MS}ms cubic-bezier(0.45, 0.05, 0.3, 1) forwards`,
              }}
            >
              <div className="backface-hidden absolute inset-0 overflow-hidden rounded-xl border border-blue-100 shadow-2xl">
                <PdfPage page={currentPage.page} alt={currentPage.title} />
              </div>
              <div className="backface-hidden rotate-y-180 absolute inset-0 rounded-xl bg-gradient-to-l from-slate-100 to-white shadow-2xl" />
            </div>
          ) : null}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 size-10 rounded-tl-2xl bg-gradient-to-tl from-slate-200 to-white shadow-[-3px_-3px_8px_rgba(0,0,0,0.08)]"
          />
        </div>
      </div>
      <p className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Hand className="size-3.5 text-brand" />
        {" Tap the page to flip"}
      </p>
      <div className="mx-auto mt-4 flex max-w-[460px] items-center justify-between">
        <button
          type="button"
          onClick={() => {
            if (!flipping) {
              setPageIndex((index) => (index - 1 + pageCount) % pageCount);
            }
          }}
          data-testid="notes-prev-button"
          aria-label="Previous page"
          className="grid size-10 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div className="text-center">
          <p
            className="font-mono text-sm font-semibold text-muted-foreground"
            data-testid="notes-counter"
          >
            {pageIndex + 1}
            {" / "}
            {pageCount}
          </p>
          <p className="text-xs text-slate-500" data-testid="notes-page-title">
            {currentPage.title}
            {" · p."}
            {currentPage.page}
          </p>
        </div>
        <button
          type="button"
          onClick={flipForward}
          data-testid="notes-next-button"
          aria-label="Next page"
          className={cn(
            "grid size-10 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95",
            flipping && "opacity-60",
          )}
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
    </div>
  );
}
