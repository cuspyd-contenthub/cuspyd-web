import { CalendarClock, Crown, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { BillingToggle, PlanCards } from "@/components/PlanCards";
import { Card, ErrorState, Overline, Page, Skeleton } from "@/components/student/kit";
import { checkoutHref } from "@/components/student/Upgrade";
import { useAuth } from "@/lib/auth";
import { daysLeft, formatDate, trackLabel } from "@/lib/format";
import { canBuy, usePlans } from "@/lib/plans";
import { useDashboard } from "@/pages/student/DashboardPage";

export function PlansPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [billing, setBilling] = useState("annual");
  const plansQuery = usePlans();
  const dashboard = useDashboard();
  const plans = plansQuery.data ?? [];
  const held = new Set((dashboard.data?.plans ?? []).map((p) => p.slug));

  const action = (plan) => {
    if (!canBuy(user, plan)) {
      return { disabled: true, label: "Not for your track", note: `${plan.name} covers a single BDS year. Your account is set up for ${trackLabel(user)}.` };
    }
    if (held.has(plan.slug)) return { label: "Extend plan", note: "Renewing adds time on top of your current end date." };
    return {};
  };

  return (
    <Page>
      <div className="mx-auto max-w-2xl text-center">
        <Overline>Plans & pricing</Overline>
        <h1 className="mt-4 font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">
          {user?.track === "mds" ? "Unlock your full NEET MDS prep" : "Unlock everything for your year"}
        </h1>
        <p className="mt-3 text-slate-600">One-off payment, no auto-renew. Access starts the moment your payment goes through.</p>
      </div>

      <CurrentPlans query={dashboard} />

      <div className="mt-10 flex justify-center">
        <BillingToggle plans={plans} billing={billing} onChange={setBilling} />
      </div>
      {plansQuery.isError ? (
        <p className="mt-4 text-center text-xs font-semibold text-amber-700">Showing standard prices. We couldn't reach the server for the latest ones.</p>
      ) : null}
      <div className="mt-12" data-testid="student-plan-cards">
        <PlanCards plans={plans} billing={billing} action={action} onChoose={(plan) => navigate(checkoutHref(plan, billing))} />
      </div>

      <p className="mt-10 flex items-center justify-center gap-2 text-center text-xs font-semibold text-slate-500">
        <ShieldCheck className="size-4 text-brand" /> Secure payments by Razorpay · UPI, cards and netbanking
      </p>
    </Page>
  );
}

function CurrentPlans({ query }) {
  if (query.isLoading) return <Skeleton className="mx-auto mt-8 h-24 max-w-3xl rounded-3xl" />;
  if (query.error) return <ErrorState className="mx-auto mt-8 max-w-3xl" error={query.error} onRetry={query.refetch} title="We couldn't load your current plan" />;
  const plans = query.data.plans;
  return (
    <Card className="mx-auto mt-8 max-w-3xl p-5 sm:p-6" data-testid="current-plans">
      <p className="flex items-center gap-2 tabular-nums text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        <Crown className="size-3.5 text-brand" /> Your current plan
      </p>
      {plans.length ? (
        <ul className="mt-3 flex flex-col gap-3">
          {plans.map((p) => (
            <li key={`${p.slug}-${p.endsAt}`} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-heading text-lg font-bold text-ink">{p.name}</span>
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <CalendarClock className="size-4 text-brand" /> until {formatDate(p.endsAt)}
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 tabular-nums text-xs font-bold text-brand">{daysLeft(p.endsAt)}d left</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-600">
          <span className="font-bold text-ink">Free plan.</span> Free lessons and a daily batch of practice MCQs. Pick a plan below to unlock the rest.
        </p>
      )}
    </Card>
  );
}
