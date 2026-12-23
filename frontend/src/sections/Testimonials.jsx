import { ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { api } from "@/lib/api";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";

// Shown while loading (and if the API is unreachable); live content comes from Admin → Website.
const FALLBACK_TESTIMONIALS = [
  {
    quote:
      "The grand tests felt harder than the real paper. On exam day I finished 40 minutes early and knew the answers felt familiar.",
    name: "Dr. Aarav Mehta",
    detail: "NEET MDS AIR 24 · GDC Mumbai",
    tag: "NEET MDS",
    avatar:
      "https://images.unsplash.com/photo-1531750026848-8ada78f641c2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHw0fHxkZW50YWwlMjBzbWlsaW5nJTIwc3R1ZGVudCUyMHBvcnRyYWl0fGVufDB8fHx8MTc5NTUyMDg4M3ww&ixlib=rb-4.1.0&q=85",
  },
  {
    quote:
      "Viva questions came straight from the flashcards I'd been revising on the bus. My examiner literally read out two of them.",
    name: "Final-year BDS student",
    detail: "Sample review · Manipal",
    tag: "Final year BDS",
    avatar:
      "https://images.unsplash.com/photo-1662850886700-4ec19bd30d11?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjBzbWlsaW5nJTIwc3R1ZGVudCUyMHBvcnRyYWl0fGVufDB8fHx8MTc5NTUyMDg4M3ww&ixlib=rb-4.1.0&q=85",
  },
  {
    quote:
      "Dental Materials finally made sense after the 3D videos. My internal assessment marks jumped by nearly 15%.",
    name: "Dr. Riya Sen",
    detail: "2nd year BDS · MAIDS Delhi",
    tag: "2nd year BDS",
    avatar:
      "https://images.pexels.com/photos/16890883/pexels-photo-16890883.png?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  },
  {
    quote:
      "One subscription replaced my video app, question bank and test series — and cost less than the three of them together.",
    name: "Dr. Kabir Anand",
    detail: "Intern · Saveetha Dental College",
    tag: "Intern",
    avatar:
      "https://images.pexels.com/photos/5888158/pexels-photo-5888158.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  },
  {
    quote:
      "The year-wise plan meant I studied exactly what my syllabus asked for — nothing extra, nothing missing.",
    name: "Dr. Meera Iyer",
    detail: "1st year BDS · Government Dental College, Mumbai",
    tag: "1st year BDS",
    avatar:
      "https://images.unsplash.com/photo-1749700332031-cf99864959ea?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwxfHxpbmRpYW4lMjBkZW50YWwlMjBzdHVkZW50JTIwcG9ydHJhaXQlMjBzbWlsaW5nfGVufDB8fHx8MTc5NTUyMTA0OXww&ixlib=rb-4.1.0&q=85",
  },
  {
    quote:
      "Score tracking kept me honest. Watching my percentile climb every week was the motivation I didn't know I needed.",
    name: "Dr. Nikhil Verma",
    detail: "NEET MDS AIR 48 · KGMU Lucknow",
    tag: "NEET MDS",
    avatar:
      "https://images.unsplash.com/photo-1749700332103-cbd639404ebf?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwzfHxpbmRpYW4lMjBkZW50YWwlMjBzdHVkZW50JTIwcG9ydHJhaXQlMjBzbWlsaW5nfGVufDB8fHx8MTc5NTUyMTA0OXww&ixlib=rb-4.1.0&q=85",
  },
];

export function Testimonials() {
  const { data: TESTIMONIALS = FALLBACK_TESTIMONIALS } = useQuery({
    queryKey: ["testimonials"],
    queryFn: async () => (await api.get("/testimonials")).testimonials,
    placeholderData: FALLBACK_TESTIMONIALS,
    staleTime: 60_000,
  });
  const trackRef = useRef(null);

  // Scroll the review track by roughly one card in the given direction (-1 or 1).
  const scrollTrack = (direction) => {
    trackRef.current?.scrollBy({
      left: direction * 340,
      behavior: "smooth",
    });
  };
  if (!TESTIMONIALS.length) return null;
  return (
    <section
      className="bg-sky py-20 sm:py-24 lg:py-28"
      id="testimonials"
      data-testid="testimonials-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-6">
          <SectionHeading
            align="left"
            overline="Social proof"
            title="What students say"
            sub="From first-year dissection halls to NEET MDS counselling — reviews from the people using Cuspyd every day."
          />
          <div className="hidden shrink-0 gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              data-testid="testimonials-prev-button"
              aria-label="Scroll to previous review"
              className="grid size-11 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              data-testid="testimonials-next-button"
              aria-label="Scroll to next review"
              className="grid size-11 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-brand hover:text-brand active:scale-95"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
        <Reveal delay={0.1}>
          <div
            ref={trackRef}
            className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 [scrollbar-width:thin]"
            data-testid="testimonials-track"
          >
            {TESTIMONIALS.map((testimonial, index) => (
              <figure
                data-testid={`testimonial-card-${index}`}
                className="flex w-[86%] shrink-0 snap-start flex-col rounded-[2rem] border border-blue-100 bg-white p-7 shadow-sm transition-all hover:-translate-y-1.5 hover:border-brand/40 hover:shadow-xl sm:w-[46%] lg:w-[calc(33.333%-14px)]"
                key={testimonial.id ?? testimonial.name}
              >
                <div className="flex items-center justify-between">
                  <Quote
                    className="size-8 fill-pop/15 text-pop"
                    aria-hidden="true"
                  />
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-brand">
                    {testimonial.tag}
                  </span>
                </div>
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-slate-700 sm:text-base">
                  “{testimonial.quote}”
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                  {testimonial.avatar ? (
                    <img src={testimonial.avatar} alt={testimonial.name} loading="lazy" className="size-11 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-blue-50 font-heading text-sm font-bold text-brand">
                      {testimonial.name.replace(/^(dr\.?|prof\.?)\s+/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                    </span>
                  )}
                  <div>
                    <p className="text-sm font-bold text-ink">
                      {testimonial.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {testimonial.detail}
                    </p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
