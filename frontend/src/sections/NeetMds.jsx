import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { SiteIcon } from "@/components/SiteIcon";
import { useSiteSection } from "@/lib/site";
import { cn } from "@/lib/utils";

export const NEET_MDS_DEFAULTS = {
  heading: {
    overline: "NEET MDS",
    title: "NEET MDS, covered",
    accent: "end to end",
    sub: "A dedicated track for the postgraduate entrance exam, built around practice.",
  },
  features: [
    {
      icon: "ListChecks",
      title: "Subject-wise MCQs",
      desc: "Question banks for every NEET MDS subject, each with explanations.",
    },
    {
      icon: "RotateCcwClock",
      title: "Previous year questions",
      desc: "Years of PYQs with verified answer keys.",
    },
    {
      icon: "Timer",
      title: "Mock tests",
      desc: "Exam-day simulation with real negative marking.",
    },
    {
      icon: "Trophy",
      title: "Grand tests",
      desc: "Full-length papers, ranked against peers.",
    },
    {
      icon: "Boxes",
      title: "3D animated concepts",
      desc: "Expert lectures with anatomy and mechanisms in 3D.",
    },
    {
      icon: "Palette",
      title: "Colour-coded notes",
      desc: "High-yield notes, colour-mapped for fast revision.",
    },
    {
      icon: "Brain",
      title: "Syndromes",
      desc: "Every high-frequency syndrome, one card each.",
    },
    {
      icon: "TrendingUp",
      title: "Score tracking",
      desc: "Watch your mock scores climb week on week.",
    },
  ],
};

export function NeetMds() {
  const c = useSiteSection("neetMds", NEET_MDS_DEFAULTS);
  return (
    <section
      id="neet-mds"
      className="relative scroll-mt-20 overflow-hidden bg-white py-20 sm:py-24 lg:py-28"
      data-testid="neet-mds-section"
    >
      <div
        aria-hidden="true"
        className="absolute -left-24 top-1/3 size-72 rounded-full bg-glow/25 blur-3xl"
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline={c.heading.overline}
          title={c.heading.title}
          accent={c.heading.accent}
          sub={c.heading.sub}
        />
        <Reveal delay={0.1}>
          <div
            className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="neet-feature-grid"
          >
            {c.features.map((feature, index) => (
              <div
                data-testid={`neet-feature-${index + 1}`}
                className="group rounded-3xl border border-blue-100 bg-white p-6 shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1.5 hover:border-brand/40 hover:shadow-[0_24px_50px_-20px_rgba(25,124,214,0.35)]"
                key={index}
              >
                <span
                  className={cn(
                    "grid size-12 place-items-center rounded-2xl transition-colors",
                    index % 2 === 0
                      ? "bg-blue-50 text-brand group-hover:bg-brand group-hover:text-white"
                      : "bg-coral-soft text-pop group-hover:bg-pop group-hover:text-white",
                  )}
                >
                  <SiteIcon name={feature.icon} className="size-5" />
                </span>
                <h3 className="mt-5 font-heading text-lg font-bold text-ink">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
