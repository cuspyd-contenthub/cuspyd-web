import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { OtpStep } from "@/components/auth/OtpStep";
import { SignupForm } from "@/components/auth/SignupForm";
import { StepIndicator } from "@/components/auth/StepIndicator";
import { useAuth } from "@/lib/auth";
import { firstName } from "@/lib/format";
import { AuthLayout } from "@/pages/auth/AuthLayout";

export function SignupPage() {
  const { startSignup, verifySignup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const plan = params.get("plan");
  const billing = params.get("billing") ?? "annual";
  const [details, setDetails] = useState(null);
  const [otpInfo, setOtpInfo] = useState(null);

  const send = async (input) => {
    const res = await startSignup({ name: input.name, email: input.email, phone: input.phone, track: input.track, bdsYear: input.bdsYear });
    setDetails(input);
    setOtpInfo(res);
    return res;
  };

  return (
    <AuthLayout
      title={otpInfo ? "Verify your email" : "Create your free account"}
      subtitle={otpInfo ? null : "Free lessons and daily MCQs from day one. Upgrade any time to unlock everything."}
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-brand hover:underline" data-testid="signup-login-link">
            Log in
          </Link>
        </>
      }
    >
      <div className="mb-6">
        <StepIndicator step={otpInfo ? 1 : 0} />
      </div>
      {otpInfo ? (
        <OtpStep
          email={details.email}
          resendInSeconds={otpInfo.resendInSeconds}
          resend={() => send(details)}
          onChangeEmail={() => setOtpInfo(null)}
          submitLabel="Create my account"
          verify={async (code) => {
            const user = await verifySignup({ email: details.email, code });
            toast.success(`Welcome to Cuspyd, ${firstName(user.name)}! Your account is ready.`);
            navigate(plan ? `/app/checkout?plan=${encodeURIComponent(plan)}&billing=${billing}` : "/app", { replace: true });
          }}
        />
      ) : (
        <SignupForm
          initial={details ?? {}}
          onSubmit={send}
          onLoginInstead={(email) => navigate(`/login?email=${encodeURIComponent(email)}`)}
        />
      )}
    </AuthLayout>
  );
}
