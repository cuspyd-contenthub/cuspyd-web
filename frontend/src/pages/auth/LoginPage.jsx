import { LoaderCircle, Mail } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { AuthField } from "@/components/auth/AuthField";
import { OtpStep } from "@/components/auth/OtpStep";
import { Button } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";
import { firstName } from "@/lib/format";
import { suggestEmail, validateEmail } from "@/lib/validation";
import { AuthLayout } from "@/pages/auth/AuthLayout";

/** Only follow ?next= to our own pages. */
const safeNext = (next) => (next && /^\/(?![\/\\])[^\\\s\u0000-\u001f]*$/.test(next) ? next : null);

export function LoginPage() {
  const { startLogin, verifyLogin } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [step, setStep] = useState("email");
  const [otpInfo, setOtpInfo] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const suggestion = !error ? suggestEmail(email) : null;

  const send = async () => {
    const res = await startLogin(email.trim());
    setOtpInfo(res);
    setStep("otp");
    return res;
  };

  return (
    <AuthLayout
      title={step === "email" ? "Welcome back" : "Check your inbox"}
      subtitle={step === "email" ? "Log in to continue your prep." : null}
      footer={
        <>
          New to Cuspyd?{" "}
          <Link to="/signup" className="font-bold text-brand hover:underline" data-testid="login-signup-link">
            Create a free account
          </Link>
        </>
      }
    >
      {step === "email" ? (
        <form
          className="flex flex-col gap-4"
          data-testid="login-form"
          noValidate
          onSubmit={async (event) => {
            event.preventDefault();
            const invalid = validateEmail(email);
            if (invalid) {
              setError(invalid);
              return;
            }
            setBusy(true);
            setError(null);
            try {
              await send();
            } catch (err) {
              setError(err instanceof ApiError && err.field("email") ? err.field("email") : errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <AuthField
            label="Email"
            icon={Mail}
            type="email"
            inputMode="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            error={error}
            hint={suggestion ? null : "We'll email you a 6-digit code. No password needed."}
            placeholder="you@college.edu"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            data-testid="login-email-input"
          />
          {suggestion ? (
            <p className="-mt-2.5 text-[13px] text-amber-700" data-testid="email-suggestion">
              Did you mean{" "}
              <button type="button" className="font-bold underline underline-offset-2" onClick={() => setEmail(suggestion)}>
                {suggestion}
              </button>
              ?
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={busy} className="h-12 w-full rounded-full bg-brand text-base font-bold shadow-lg shadow-blue-600/25 hover:bg-[#156BBB]" data-testid="login-submit">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
            {busy ? "Sending code…" : "Email me a login code"}
          </Button>
        </form>
      ) : (
        <OtpStep
          email={email.trim()}
          resendInSeconds={otpInfo?.resendInSeconds}
          resend={send}
          onChangeEmail={() => setStep("email")}
          submitLabel="Log in"
          verify={async (code) => {
            const user = await verifyLogin({ email: email.trim(), code });
            toast.success(`Welcome back, ${firstName(user.name)}!`);
            navigate(safeNext(params.get("next")) ?? homeFor(user), { replace: true });
          }}
        />
      )}
    </AuthLayout>
  );
}
