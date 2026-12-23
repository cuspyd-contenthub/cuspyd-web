import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarClock, Check, CircleAlert, FlaskConical, LoaderCircle, PartyPopper, RotateCcw, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { BTN_PRIMARY, BTN_SECONDARY, BrandPanel, Card, Overline, Page, Skeleton, useInvalidateLearning } from "@/components/student/kit";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LESSON_TYPE_LABELS, formatDate, formatINR, trackLabel } from "@/lib/format";
import { canBuy, usePlans } from "@/lib/plans";
import { cn } from "@/lib/utils";

const RAZORPAY_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let razorpayScript = null;

/** Loads Razorpay Checkout once per page load. */
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  razorpayScript ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayScript = null;
      reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  return razorpayScript;
}

function coverageText(plan, user) {
  if (plan.coversMds) return "NEET MDS / NExT plus all four BDS years";
  if (plan.bdsCoverage === "all") return "All four BDS years";
  if (plan.bdsCoverage === "own_year") return `Covers your year: ${trackLabel(user)}`;
  return "Selected content";
}

export function CheckoutPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const slug = params.get("plan");
  const billing = params.get("billing") === "monthly" ? "monthly" : "annual";
  const plansQuery = usePlans();
  const invalidate = useInvalidateLearning();

  const [stage, setStage] = useState("review"); // review | simulate | success | failed
  const [order, setOrder] = useState(null);
  const [paidUntil, setPaidUntil] = useState(null);
  const [failure, setFailure] = useState(null);
  const [paying, setPaying] = useState(false);

  const plan = plansQuery.data?.find((p) => p.slug === slug);
  const waiting = plansQuery.isPlaceholderData && !plansQuery.isError;

  const succeed = async (endsAt) => {
    setPaidUntil(endsAt);
    setStage("success");
    await invalidate();
  };
  const fail = (message) => {
    setFailure(message);
    setStage("failed");
  };

  const createOrder = useMutation({ mutationFn: () => api.post("/checkout/orders", { plan: slug, billing }) });

  const pay = async () => {
    setPaying(true);
    setFailure(null);
    try {
      const created = await createOrder.mutateAsync();
      setOrder(created);
      if (created.mode === "simulated") {
        setStage("simulate");
        setPaying(false);
        return;
      }
      await loadRazorpay();
      const rzp = new window.Razorpay({
        key: created.keyId,
        order_id: created.razorpayOrderId,
        amount: created.amount,
        currency: created.currency,
        name: "Cuspyd",
        description: created.plan.name,
        prefill: created.prefill,
        theme: { color: "#197CD6" },
        handler: async (response) => {
          setPaying(true);
          try {
            const res = await api.post("/checkout/verify", { orderId: created.orderId, ...response });
            await succeed(res.endsAt);
          } catch (err) {
            fail(errorMessage(err));
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            api.post(`/checkout/orders/${created.orderId}/failed`, { reason: "Cancelled at checkout" }).catch(() => {});
            setPaying(false);
            fail("You closed the payment window before paying. No money was taken.");
          },
        },
      });
      rzp.on?.("payment.failed", (resp) => {
        toast.error(resp?.error?.description ?? "Payment failed");
      });
      rzp.open();
    } catch (err) {
      setPaying(false);
      toast.error(errorMessage(err, err?.message));
    }
  };

  const simulate = useMutation({
    mutationFn: (outcome) => api.post(`/checkout/orders/${order.orderId}/simulate`, { outcome }),
    onSuccess: (res) => (res.status === "paid" ? succeed(res.endsAt) : fail("The test payment was declined. No money was taken.")),
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (waiting) {
    return (
      <Page className="max-w-4xl">
        <Skeleton className="h-96 rounded-[2rem]" />
      </Page>
    );
  }

  if (!plan) {
    return (
      <Page className="max-w-xl">
        <Card className="flex flex-col items-center gap-3 p-8 text-center" data-testid="checkout-invalid-plan">
          <CircleAlert className="size-9 text-amber-500" />
          <h1 className="font-heading text-2xl font-extrabold text-ink">We couldn't find that plan</h1>
          <p className="text-sm text-slate-600">The link may be old, or the plan is no longer offered. Pick one from the plans page.</p>
          <Link to="/app/plans" className={BTN_PRIMARY} data-testid="checkout-back-to-plans">
            See plans
          </Link>
        </Card>
      </Page>
    );
  }

  if (!canBuy(user, plan)) {
    return (
      <Page className="max-w-xl">
        <Card className="flex flex-col items-center gap-3 p-8 text-center" data-testid="checkout-wrong-track">
          <CircleAlert className="size-9 text-amber-500" />
          <h1 className="font-heading text-2xl font-extrabold text-ink">{plan.name} isn't for your track</h1>
          <p className="text-sm text-slate-600">
            It covers a single BDS year, and your account is set up for {trackLabel(user)}. Choose a plan that covers your track instead.
          </p>
          <Link to="/app/plans" className={BTN_PRIMARY}>
            See plans
          </Link>
        </Card>
      </Page>
    );
  }

  if (stage === "success") {
    return (
      <Page className="max-w-2xl">
        <BrandPanel className="p-8 text-center sm:p-12" data-testid="checkout-success">
          <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-white/15">
            <PartyPopper className="size-8 text-glow" />
          </span>
          <h1 className="mt-5 font-heading text-4xl font-extrabold tracking-tight">You're all set</h1>
          <p className="mt-3 text-blue-100">
            <span className="font-bold text-white">{plan.name}</span> is active
            {paidUntil ? (
              <>
                {" "}
                until <span className="font-bold text-white" data-testid="checkout-ends-at">{formatDate(paidUntil)}</span>
              </>
            ) : null}
            . A receipt is on its way to {user.email}.
          </p>
          <Link to="/app" className={cn(BTN_PRIMARY, "mt-8 bg-white px-6 py-3 text-brand hover:bg-blue-50")} data-testid="checkout-go-dashboard">
            Start learning <ArrowRight className="size-4" />
          </Link>
        </BrandPanel>
      </Page>
    );
  }

  const price = billing === "annual" ? plan.priceAnnual : plan.priceMonthly;
  const setBilling = (value) => setParams({ plan: slug, billing: value }, { replace: true });

  return (
    <Page className="max-w-5xl">
      <Link to="/app/plans" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-brand" data-testid="checkout-back">
        <ArrowLeft className="size-4" /> All plans
      </Link>
      <div className="mt-4">
        <Overline>Checkout</Overline>
        <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Review your plan</h1>
      </div>

      {stage === "failed" ? (
        <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center sm:justify-between" data-testid="checkout-failed">
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-rose-500" />
            <div>
              <p className="font-bold text-ink">Payment didn't go through</p>
              <p className="text-sm text-slate-600">{failure}</p>
            </div>
          </div>
          <button type="button" onClick={pay} disabled={paying} className={cn(BTN_PRIMARY, "shrink-0")} data-testid="checkout-retry">
            <RotateCcw className="size-4" /> Try again
          </button>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6 sm:p-8" data-testid="checkout-summary">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="tabular-nums text-[11px] font-semibold uppercase tracking-widest text-brand">Plan</p>
              <h2 className="mt-1 font-heading text-2xl font-black tracking-tight text-ink" data-testid="checkout-plan-name">
                {plan.name}
              </h2>
              <p className="text-sm text-slate-500">{plan.blurb}</p>
            </div>
            <div className="inline-flex rounded-full border border-slate-200 bg-white p-1" role="group" aria-label="Billing period">
              {["monthly", "annual"].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setBilling(value)}
                  aria-pressed={billing === value}
                  data-testid={`checkout-billing-${value}`}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm font-bold capitalize transition-all",
                    billing === value ? "bg-brand text-white shadow" : "text-slate-500 hover:text-ink",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <dl className="mt-6 divide-y divide-blue-50 rounded-2xl border border-blue-100 bg-sky/50 text-sm">
            <Row label="What it covers" value={coverageText(plan, user)} testid="checkout-coverage" />
            <Row label="Unlocks" value={(plan.unlocks ?? []).map((t) => LESSON_TYPE_LABELS[t]).join(", ") || "Everything"} />
            <Row label="Access" value={billing === "annual" ? "1 year from today" : "30 days from today"} />
            <Row label="Renewal" value="No auto-renew. Renewing extends from your current end date." />
          </dl>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blue-50 text-brand">
                  <Check className="size-3" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-6 sm:p-7">
            <p className="text-sm font-semibold text-slate-500">Total due today</p>
            <p className="mt-1 font-heading text-5xl font-extrabold tracking-tight text-ink" data-testid="checkout-price">
              {formatINR(price)}
            </p>
            <p className="mt-1 tabular-nums text-xs text-brand">
              {billing === "annual" ? `≈ ${formatINR(Math.round(plan.priceAnnual / 12))}/mo · billed once a year` : "one-off · 30 days access"}
            </p>
            <button
              type="button"
              onClick={pay}
              disabled={paying}
              className={cn(BTN_PRIMARY, "mt-6 w-full py-3.5 text-base")}
              data-testid="checkout-pay-button"
            >
              {paying ? <LoaderCircle className="size-5 animate-spin" /> : null}
              Pay {formatINR(price)}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="size-3.5 text-brand" /> Secure checkout by Razorpay
            </p>
          </Card>
          <p className="flex items-start gap-2 px-2 text-xs leading-relaxed text-slate-500">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand" />
            Access starts as soon as the payment is confirmed. A receipt is emailed to {user.email}.
          </p>
        </div>
      </div>

      <Dialog open={stage === "simulate"} onOpenChange={(open) => !open && !simulate.isPending && fail("You closed the test payment window. Nothing was charged.")}>
        <DialogContent className="rounded-[1.5rem] p-6 sm:max-w-md" data-testid="simulate-dialog">
          <DialogHeader>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-700">
              <FlaskConical className="size-3.5" /> Development mode
            </span>
            <DialogTitle className="mt-2 font-heading text-xl font-extrabold text-ink">Test payment (development mode)</DialogTitle>
            <DialogDescription>
              Razorpay keys aren't configured, so no real payment happens. Choose an outcome to test the flow for {plan.name} ({formatINR(order?.amount ?? price)}).
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="button"
              onClick={() => simulate.mutate("success")}
              disabled={simulate.isPending}
              className={cn(BTN_PRIMARY, "flex-1 bg-emerald-600 shadow-emerald-600/25 hover:bg-emerald-700")}
              data-testid="simulate-success"
            >
              {simulate.isPending && simulate.variables === "success" ? <LoaderCircle className="size-4 animate-spin" /> : null}
              Pay successfully
            </button>
            <button
              type="button"
              onClick={() => simulate.mutate("failure")}
              disabled={simulate.isPending}
              className={cn(BTN_SECONDARY, "flex-1 hover:border-rose-300 hover:text-rose-600")}
              data-testid="simulate-failure"
            >
              Simulate failure
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </Page>
  );
}

function Row({ label, value, testid }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="shrink-0 font-semibold text-slate-500">{label}</dt>
      <dd className="font-semibold text-ink sm:text-right" data-testid={testid}>
        {value}
      </dd>
    </div>
  );
}
