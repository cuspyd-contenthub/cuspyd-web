import { BadgeCheck } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { OtpStep } from "@/components/auth/OtpStep";
import { SignupForm } from "@/components/auth/SignupForm";
import { StepIndicator } from "@/components/auth/StepIndicator";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateLead } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";
import { firstName } from "@/lib/format";

export const TrialDialogContext = createContext(null);

export function useTrialDialog() {
  const context = useContext(TrialDialogContext);
  if (!context) throw Error("useTrialDialog must be used inside <TrialDialogProvider>");
  return context;
}

const checkoutUrl = (plan, billing) => `/app/checkout?plan=${encodeURIComponent(plan.slug)}&billing=${billing ?? "annual"}`;

/**
 * Provides `openTrial({ plan, billing, interest })` to the landing page.
 * Visitors get the signup dialog; logged-in students go straight to their
 * dashboard, or to checkout when they picked a plan.
 */
export function TrialDialogProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState({});

  const openTrial = (next = {}) => {
    if (user) {
      navigate(next.plan && user.role === "student" ? checkoutUrl(next.plan, next.billing) : homeFor(user));
      return;
    }
    setOptions(next);
    setOpen(true);
  };

  return (
    <TrialDialogContext.Provider value={{ openTrial }}>
      {children}
      <TrialDialog open={open} onOpenChange={setOpen} options={options} />
    </TrialDialogContext.Provider>
  );
}

export function TrialDialog({ open, onOpenChange, options }) {
  const { startSignup, verifySignup } = useAuth();
  const navigate = useNavigate();
  const createLead = useCreateLead();
  // "details" → "otp" (account) or "lead-done" (hands-on interest)
  const [step, setStep] = useState("details");
  const [details, setDetails] = useState(null);
  const [otpInfo, setOtpInfo] = useState(null);

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen) {
      setTimeout(() => {
        setStep("details");
        setOtpInfo(null);
      }, 200);
    }
    onOpenChange(nextOpen);
  };

  const sendCode = async (input) => {
    const res = await startSignup({ name: input.name, email: input.email, phone: input.phone, track: input.track, bdsYear: input.bdsYear });
    setDetails(input);
    setOtpInfo(res);
    setStep("otp");
    return res;
  };

  const verify = async (code) => {
    const user = await verifySignup({ email: details.email, code });
    toast.success(`Welcome to Cuspyd, ${firstName(user.name)}! Your account is ready.`);
    handleOpenChange(false);
    navigate(options.plan ? checkoutUrl(options.plan, options.billing) : "/app");
  };

  const titles = {
    details: ["Start your free trial", "Create your free account — free lessons and daily MCQs from day one. No card needed."],
    otp: ["Verify your email", "Enter the code we just emailed you to create your account."],
    "lead-done": ["You're on the list!", "We've saved your details — the hands-on team will be in touch with dates and venues."],
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent data-testid="trial-dialog" className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl font-black text-ink">{titles[step][0]}</DialogTitle>
          <DialogDescription>{titles[step][1]}</DialogDescription>
        </DialogHeader>
        {step !== "lead-done" ? <StepIndicator step={step === "otp" ? 1 : 0} /> : null}

        {step === "details" ? (
          <>
            <SignupForm
              includeHandsOn
              initial={details ?? { interest: options.interest }}
              planName={options.plan?.name}
              onSubmit={sendCode}
              onHandsOn={async (lead) => {
                await createLead.mutateAsync({ ...lead, plan: null });
                setStep("lead-done");
              }}
              onLoginInstead={(email) => {
                handleOpenChange(false);
                navigate(`/login?email=${encodeURIComponent(email)}`);
              }}
            />
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <button
                type="button"
                className="font-bold text-brand hover:underline"
                onClick={() => {
                  handleOpenChange(false);
                  navigate("/login");
                }}
                data-testid="trial-login-link"
              >
                Log in
              </button>
            </p>
          </>
        ) : null}

        {step === "otp" ? (
          <OtpStep
            email={details.email}
            resendInSeconds={otpInfo?.resendInSeconds}
            verify={verify}
            resend={() => sendCode(details)}
            onChangeEmail={() => setStep("details")}
            submitLabel="Create my account"
          />
        ) : null}

        {step === "lead-done" ? (
          <div className="flex flex-col items-center gap-4 py-2 text-center" data-testid="trial-success-panel">
            <span className="grid size-14 place-items-center rounded-full bg-blue-50 text-brand">
              <BadgeCheck className="size-8" />
            </span>
            <Button type="button" onClick={() => handleOpenChange(false)} data-testid="trial-success-close-button" className="w-full bg-brand hover:bg-brand/90">
              Done
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
