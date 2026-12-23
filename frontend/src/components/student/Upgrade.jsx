import { ArrowRight, Lock, Sparkles } from "lucide-react";
import { Link } from "react-router";
import { BTN_PRIMARY, BTN_SECONDARY, BrandPanel, LessonTypeIcon } from "@/components/student/kit";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LESSON_TYPE_LABELS, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export const checkoutHref = (plan, billing = "annual") => `/app/checkout?plan=${encodeURIComponent(plan.slug)}&billing=${billing}`;

/** The plans that would unlock something, each with a checkout button. */
export function UnlockingPlans({ plans, onNavigate, dark = false }) {
  if (!plans?.length) {
    return (
      <div className={cn("rounded-2xl p-4 text-sm", dark ? "bg-white/10 text-blue-50" : "bg-sky text-slate-600")}>
        No plan you can buy unlocks this right now.{" "}
        <Link to="/app/plans" onClick={onNavigate} className={cn("font-bold underline-offset-2 hover:underline", dark ? "text-glow" : "text-brand")}>
          See all plans
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2.5" data-testid="unlocking-plans">
      {plans.map((plan) => (
        <li
          key={plan.slug}
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl border p-4",
            dark ? "border-white/15 bg-white/10" : plan.popular ? "border-brand bg-blue-50/60" : "border-slate-200 bg-white",
          )}
        >
          <div className="min-w-0">
            <p className={cn("flex items-center gap-2 font-heading text-base font-bold", dark ? "text-white" : "text-ink")}>
              {plan.name}
              {plan.popular ? (
                <span className="rounded-full bg-pop px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-white">Popular</span>
              ) : null}
            </p>
            <p className={cn("mt-0.5 tabular-nums text-xs", dark ? "text-aqua" : "text-slate-500")}>
              {formatINR(plan.priceAnnual)}/yr · or {formatINR(plan.priceMonthly)}/mo
            </p>
          </div>
          <Link
            to={checkoutHref(plan)}
            onClick={onNavigate}
            data-testid={`unlock-plan-${plan.slug}`}
            className={cn(
              BTN_PRIMARY,
              "shrink-0 px-4 py-2",
              dark && "bg-white text-brand shadow-blue-900/30 hover:bg-blue-50",
            )}
          >
            Choose
            <ArrowRight className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Shown when a student clicks a locked lesson in the syllabus. */
export function UpgradeDialog({ lesson, plans, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden rounded-[1.75rem] p-0 sm:max-w-lg" data-testid="upgrade-dialog">
        <div className="bg-gradient-to-br from-brand via-[#1A70C2] to-navy p-6 text-white">
          <span className="grid size-11 place-items-center rounded-2xl bg-white/15">
            <Lock className="size-5 text-glow" />
          </span>
          <DialogHeader className="mt-4">
            <DialogTitle className="font-heading text-2xl font-extrabold leading-tight tracking-tight text-white">
              Unlock “{lesson?.title}”
            </DialogTitle>
            <DialogDescription className="text-blue-100">
              This {LESSON_TYPE_LABELS[lesson?.type]?.toLowerCase() ?? "lesson"} is part of a paid plan. Pick a plan and it unlocks the moment
              your payment goes through.
            </DialogDescription>
          </DialogHeader>
        </div>
        <div className="flex flex-col gap-4 p-6">
          <UnlockingPlans plans={plans} onNavigate={() => onOpenChange(false)} />
          <Link to="/app/plans" onClick={() => onOpenChange(false)} className="text-center text-sm font-bold text-brand hover:underline">
            Compare all plans
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Replaces lesson content when the API answers 402 locked. */
export function Paywall({ lesson, course, plans }) {
  return (
    <BrandPanel className="p-6 sm:p-10" data-testid="lesson-paywall">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wide text-aqua">
            <Lock className="size-3.5" /> Locked lesson
          </span>
          <h2 className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{lesson?.title}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-blue-100">
            <LessonTypeIcon type={lesson?.type} className="size-4 text-glow" />
            {LESSON_TYPE_LABELS[lesson?.type]} · {course?.title}
          </p>
          <p className="mt-5 max-w-md leading-relaxed text-blue-50">
            Upgrade to keep going. Your plan unlocks instantly after payment, and every free lesson stays open in the meantime.
          </p>
          <ul className="mt-5 flex flex-col gap-2 text-sm text-blue-50">
            {["3D video lectures, notes and flashcards", "Unlimited practice MCQs", "Timed tests with a leaderboard"].map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Sparkles className="size-4 text-glow" /> {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <p className="tabular-nums text-xs font-semibold uppercase tracking-widest text-aqua">Plans that unlock this</p>
          <UnlockingPlans plans={plans} dark />
          <div className="flex flex-wrap gap-2 pt-1">
            {course?.slug ? (
              <Link to={`/app/courses/${course.slug}`} className={cn(BTN_SECONDARY, "border-white/30 bg-transparent text-white hover:border-white hover:text-white")} data-testid="paywall-back-to-course">
                Back to course
              </Link>
            ) : null}
            <Link to="/app/plans" className="inline-flex items-center px-3 text-sm font-bold text-glow hover:underline" data-testid="paywall-all-plans">
              Compare all plans
            </Link>
          </div>
        </div>
      </div>
    </BrandPanel>
  );
}
