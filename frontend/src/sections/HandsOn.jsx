import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { useTrialDialog } from "@/components/TrialDialog";
import { buttonVariants } from "@/components/ui/button";
import { useSiteSection } from "@/lib/site";
import { cn } from "@/lib/utils";

export const HANDS_ON_DEFAULTS = {
  heading: {
    overline: "Hands-on program",
    title: "From the app to the chairside",
    accent: "",
    sub: "Bridge theory with clinical practice: Cuspyd's hands-on pathway takes you from online learning to supervised clinical training, with certification on completion.",
  },
  steps: [
    { title: "Learn online", desc: "Theory modules on the app." },
    { title: "Assess virtually", desc: "Online assessment." },
    { title: "Train hands-on", desc: "Supervised practice at partnered clinics." },
    { title: "Get certified", desc: "Certification on successful completion." },
  ],
  includes: [
    "Hands-on workshops",
    "Supervised training",
    "Practical exposure",
    "Clinical skill development",
    "Certification",
  ],
  ctaLabel: "Register interest",
  note: "Course names, venues and dates are placeholders until the program details are confirmed.",
  mainImage:
    "https://images.pexels.com/photos/30902103/pexels-photo-30902103.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  sideImage:
    "https://images.pexels.com/photos/4069882/pexels-photo-4069882.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  badge: "Mentored by MDS faculty",
};

export function HandsOn() {
  const { openTrial } = useTrialDialog();
  const c = useSiteSection("handsOn", HANDS_ON_DEFAULTS);
  return (
    <section
      id="clinical"
      className="scroll-mt-20 bg-white py-20 sm:py-24 lg:py-28"
      data-testid="hands-on-section"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div>
          <SectionHeading
            align="left"
            overline={c.heading.overline}
            title={c.heading.title}
            accent={c.heading.accent}
            sub={c.heading.sub}
          />
          <ol className="mt-8 flex flex-col">
            {c.steps.map((step, index) => (
              <Reveal delay={0.08 * index} key={index}>
                <li
                  className="relative flex gap-5 pb-7 last:pb-0"
                  data-testid={`handson-step-${index + 1}`}
                >
                  {index < c.steps.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-[21px] top-11 h-[calc(100%-2.5rem)] w-0.5 bg-blue-100"
                    />
                  ) : null}
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand font-heading text-base font-extrabold text-white shadow-lg shadow-blue-600/30">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="pt-1.5">
                    <h3 className="font-heading text-base font-black text-ink">
                      {step.title}
                    </h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={0.2}>
            <div className="mt-8">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
                Everything included in Hands-on
              </p>
              <div
                className="mt-3 flex flex-wrap gap-2"
                data-testid="handson-included-chips"
              >
                {c.includes.map((item, i) => (
                  <span
                    className="rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-brand"
                    key={i}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openTrial({
                  interest: "Hands-on program",
                })
              }
              data-testid="handson-register-button"
              className={cn(
                buttonVariants({
                  size: "lg",
                }),
                "mt-8 h-12 rounded-full bg-brand px-7 text-white shadow-lg shadow-blue-600/30 hover:bg-[#156BBB]",
              )}
            >
              {c.ctaLabel}
            </button>
            <p className="mt-4 text-xs italic text-muted-foreground">
              {c.note}
            </p>
          </Reveal>
        </div>
        <Reveal delay={0.15} className="relative">
          <div className="overflow-hidden rounded-[2.5rem] shadow-[0_40px_80px_-30px_rgba(25,124,214,0.5)]">
            <img
              src={c.mainImage}
              alt="Dental students practising on phantom head simulators in a training lab"
              loading="lazy"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div className="absolute -bottom-8 -left-2 hidden w-44 overflow-hidden rounded-2xl border-4 border-background shadow-xl sm:block lg:-left-8">
            <img
              src={c.sideImage}
              alt="Two dental students in scrubs collaborating on a simulation model"
              loading="lazy"
              className="aspect-square w-full object-cover"
            />
          </div>
          <div className="absolute -right-2 -top-4 animate-float rounded-2xl bg-pop px-4 py-2.5 shadow-xl shadow-blue-900/30 lg:-right-4">
            <p className="text-xs font-bold text-white">
              {c.badge}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
