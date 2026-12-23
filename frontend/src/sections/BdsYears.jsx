import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { useSiteSection } from "@/lib/site";

export const BDS_YEARS_DEFAULTS = {
  heading: {
    overline: "BDS · year-wise plans",
    title: "Pick your year,",
    accent: "get your plan",
    sub: "Each BDS year gets its own plan: that year's subjects as 3D video lectures, structured notes, topic-wise MCQs, flashcards and tests.",
  },
  formats: ["Videos", "Notes", "MCQs", "Flashcards", "Tests"],
  years: [
    {
      year: "Year 1",
      title: "1st year BDS",
      subjects: [
        "General Human Anatomy",
        "Physiology & Biochemistry",
        "Dental Anatomy & Oral Histology",
      ],
    },
    {
      year: "Year 2",
      title: "2nd year BDS",
      subjects: [
        "Pathology & Microbiology",
        "Pharmacology",
        "Dental Materials",
        "Pre-clinical Prosthodontics & Conservative Dentistry",
      ],
    },
    {
      year: "Year 3",
      title: "3rd year BDS",
      subjects: [
        "General Medicine",
        "General Surgery",
        "Oral Pathology & Microbiology",
        "Clinical postings begin",
      ],
    },
    {
      year: "Year 4",
      title: "Final year BDS",
      subjects: [
        "Prosthodontics",
        "Conservative & Endodontics",
        "Oral Surgery",
        "Periodontics",
        "Orthodontics",
        "Pedodontics",
        "Oral Medicine & Radiology",
        "Public Health Dentistry",
      ],
    },
  ],
  footnote:
    "Subject grouping follows the standard BDS curriculum; final plan contents to be confirmed.",
};

export function BdsYears() {
  const trackRef = useRef(null);
  const c = useSiteSection("bdsYears", BDS_YEARS_DEFAULTS);

  // Scroll the card track roughly one card left (-1) or right (1).
  const scrollTrack = (direction) => {
    trackRef.current?.scrollBy({
      left: direction * 320,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="years"
      className="scroll-mt-20 bg-white py-20 sm:py-24 lg:py-28"
      data-testid="years-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-6">
          <SectionHeading
            align="left"
            overline={c.heading.overline}
            title={c.heading.title}
            accent={c.heading.accent}
            sub={c.heading.sub}
          />
          <div className="hidden shrink-0 gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              data-testid="years-prev-button"
              aria-label="Scroll to previous year"
              className="grid size-11 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              data-testid="years-next-button"
              aria-label="Scroll to next year"
              className="grid size-11 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
        <Reveal delay={0.1}>
          <div
            ref={trackRef}
            className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:thin] sm:gap-6"
            data-testid="years-track"
          >
            {c.years.map((plan, index) => (
              <article
                data-testid={`year-card-${index + 1}`}
                className="group relative flex w-[82%] shrink-0 snap-start flex-col overflow-hidden rounded-[2rem] border-2 border-slate-100 bg-white p-7 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1.5 hover:border-brand/40 hover:shadow-[0_30px_60px_-25px_rgba(25,124,214,0.45)] sm:w-[46%] lg:w-[calc(25%-18px)]"
                key={index}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 top-2 font-heading text-[6rem] font-extrabold leading-none text-blue-50 transition-colors group-hover:text-blue-100"
                >
                  {index + 1}
                </span>
                <span className="relative inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand">
                  {plan.year}
                </span>
                <h3 className="relative mt-4 font-heading text-2xl font-extrabold tracking-tight text-ink">
                  {plan.title}
                </h3>
                <ul className="mt-4 flex flex-1 flex-col gap-2.5">
                  {(plan.subjects ?? []).map((subject, i) => (
                    <li
                      className="flex items-start gap-2.5 text-sm leading-snug text-slate-600"
                      key={i}
                    >
                      <span
                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-pop"
                        aria-hidden="true"
                      />
                      {subject}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
                  {c.formats.map((format, i) => (
                    <span
                      className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-slate-500"
                      key={i}
                    >
                      {format}
                    </span>
                  ))}
                </div>
                <a
                  href="#pricing"
                  data-testid={`year-card-cta-${index + 1}`}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand transition-colors hover:text-navy"
                >
                  Get this plan
                  <ArrowRight className="size-4" />
                </a>
              </article>
            ))}
          </div>
        </Reveal>
        <p className="mt-2 text-xs italic text-muted-foreground">
          {c.footnote}
        </p>
      </div>
    </section>
  );
}
