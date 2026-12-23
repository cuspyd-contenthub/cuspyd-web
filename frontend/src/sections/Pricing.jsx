import { BadgeCheck } from "lucide-react";
import { useState } from "react";
import { BillingToggle, PlanCards } from "@/components/PlanCards";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { useTrialDialog } from "@/components/TrialDialog";
import { interestForPlan, usePlans } from "@/lib/plans";

// Plans and prices come from the API (managed in the admin portal).
export function Pricing() {
  const { openTrial } = useTrialDialog();
  const [billing, setBilling] = useState("annual");
  const { data: plans } = usePlans();
  return (
    <section id="pricing" className="relative scroll-mt-20 bg-gradient-to-b from-white to-sky py-20 sm:py-24 lg:py-28" data-testid="pricing-section">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline="View plans"
          title="Purchase your plan"
          sub="Pricing appears only here. Pick a plan, start your trial, and everything lives in the app."
        />
        <Reveal delay={0.08}>
          <div className="mt-8 flex justify-center">
            <BillingToggle plans={plans} billing={billing} onChange={setBilling} />
          </div>
        </Reveal>
        <div className="mt-10">
          <PlanCards
            plans={plans}
            billing={billing}
            onChoose={(plan) => openTrial({ plan: { slug: plan.slug, name: plan.name }, billing, interest: interestForPlan(plan) })}
          />
        </div>
        <Reveal delay={0.3}>
          <p className="mt-8 flex flex-wrap items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <BadgeCheck className="size-4 text-brand" />
            Secure payments by Razorpay — UPI, cards and netbanking. Your plan unlocks the moment payment succeeds.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
