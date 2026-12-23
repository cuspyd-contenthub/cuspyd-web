import { ArrowRight, Star } from "lucide-react";
import { HeroCompare } from "@/components/demos/HeroCompare";
import { Reveal } from "@/components/Reveal";
import { useTrialDialog } from "@/components/TrialDialog";
import { useSiteSection } from "@/lib/site";
import { cn } from "@/lib/utils";

export const HERO_DEFAULTS = {
  badge: "Made by dentists, for dental students",
  headline: "Your complete dental prep,",
  headlineAccent: "in one app.",
  subtitle:
    "Year-wise BDS plans, BDS NExT and NEET MDS prep, plus hands-on clinical courses — 3D video lectures, notes, MCQs, flashcards and tests, all in one place.",
  primaryCta: "Start your free trial",
  secondaryCta: "View plans",
  studentCount: "45,000+",
  studentLabel: "dental students",
  avatars: [
    "https://images.unsplash.com/photo-1531750026848-8ada78f641c2?w=96&h=96&fit=crop&q=80",
    "https://images.unsplash.com/photo-1662850886700-4ec19bd30d11?w=96&h=96&fit=crop&q=80",
    "https://images.unsplash.com/photo-1749700332031-cf99864959ea?w=96&h=96&fit=crop&q=80",
    "https://images.pexels.com/photos/5888158/pexels-photo-5888158.jpeg?auto=compress&cs=tinysrgb&w=96&h=96&fit=crop",
  ],
  stats: [
    { value: "4.9", suffix: "/5", label: "rating from 280+ dental colleges" },
    { value: "12k", suffix: "+", label: "MCQs in the NExT-pattern QBank" },
    { value: "98", suffix: "%", label: "of users report clearing their year" },
  ],
};

// Column count follows the number of stats (static classes for Tailwind).
const STAT_COLS = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

// Test ids of the original three stats, kept stable for existing tests.
const STAT_TESTIDS = ["hero-stat-rating", "hero-stat-mcqs", "hero-stat-passrate"];

export function Hero() {
  const { openTrial } = useTrialDialog();
  const c = useSiteSection("hero", HERO_DEFAULTS);
  return (
    <section
      id="top"
      className="relative overflow-hidden bg-gradient-to-b from-sky via-white to-white"
      data-testid="hero-section"
    >
      <div
        aria-hidden="true"
        className="bg-dots absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -right-40 -top-40 size-[34rem] rounded-full bg-glow/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -left-32 top-1/2 size-80 rounded-full bg-brand/10 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-7xl gap-14 px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-8 lg:pb-28 lg:pt-20">
        <div className="lg:col-span-6">
          <Reveal>
            <p
              className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/80 py-1.5 pl-1.5 pr-4 text-xs font-bold text-brand shadow-sm backdrop-blur"
              data-testid="hero-badge"
            >
              <span className="rounded-full bg-pop px-2.5 py-1 text-[10px] uppercase tracking-wider text-white">
                New
              </span>
              {c.badge}
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="mt-7 font-heading text-[2.7rem] font-extrabold leading-[1.02] tracking-tight text-ink text-balance sm:text-6xl lg:text-[4.4rem]">
              {`${c.headline} `}
              <span className="text-gradient animate-shine">
                {c.headlineAccent}
              </span>
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              {c.subtitle}
            </p>
          </Reveal>
          <Reveal delay={0.24}>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openTrial()}
                data-testid="hero-cta-trial-button"
                className="group inline-flex items-center gap-2 rounded-full bg-brand px-7 py-4 text-base font-bold text-white shadow-xl shadow-blue-600/30 transition-[transform,box-shadow,background-color] hover:-translate-y-0.5 hover:bg-[#156BBB] hover:shadow-blue-600/45 active:scale-[0.98]"
              >
                {c.primaryCta}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </button>
              <a
                href="#pricing"
                data-testid="hero-cta-plans-button"
                className="inline-flex items-center gap-2 rounded-full border-2 border-slate-200 bg-white px-7 py-[14px] text-base font-bold text-ink transition-[transform,border-color] hover:-translate-y-0.5 hover:border-brand/50 active:scale-[0.98]"
              >
                {c.secondaryCta}
              </a>
            </div>
          </Reveal>
          <Reveal delay={0.3}>
            <div
              className="mt-8 flex items-center gap-4"
              data-testid="hero-social-proof"
            >
              <div className="flex -space-x-3">
                {c.avatars.map((avatar, index) => (
                  <img
                    src={avatar}
                    alt=""
                    className="size-10 rounded-full border-2 border-white object-cover shadow"
                    key={`${index}-${avatar}`}
                  />
                ))}
              </div>
              <div>
                <p className="flex items-center gap-0.5 text-pop">
                  {[0, 1, 2, 3, 4].map((star) => (
                    <Star className="size-4 fill-pop" key={star} />
                  ))}
                </p>
                <p className="text-sm text-slate-600">
                  {"Loved by "}
                  <span className="font-bold text-ink">{c.studentCount}</span>
                  {` ${c.studentLabel}`}
                </p>
              </div>
            </div>
          </Reveal>
        </div>
        <div className="relative lg:col-span-6">
          <Reveal delay={0.15}>
            <HeroCompare />
          </Reveal>
        </div>
      </div>
      <div className="relative mx-auto -mt-6 max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Reveal delay={0.35}>
          <dl
            className={cn(
              "grid divide-x divide-blue-100 rounded-3xl border border-blue-100 bg-white/90 py-6 shadow-[0_20px_50px_-25px_rgba(25,124,214,0.35)] backdrop-blur",
              STAT_COLS[c.stats.length] ?? "grid-cols-3",
            )}
          >
            {c.stats.map((stat, index) => (
              <div
                data-testid={STAT_TESTIDS[index] ?? `hero-stat-${index + 1}`}
                className="px-3 text-center sm:px-6"
                key={index}
              >
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-heading text-3xl font-extrabold tracking-tight text-brand sm:text-5xl">
                  {stat.value}
                  <span className="text-pop">{stat.suffix}</span>
                </dd>
                <dd className="mt-1.5 text-xs leading-snug text-slate-500 sm:text-sm">
                  {stat.label}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
