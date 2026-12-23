import { LoaderCircle, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { OtpInput } from "@/components/auth/OtpInput";
import { Button } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/api";

/**
 * "Check your inbox" step shared by signup and login.
 * verify(code) and resend() return promises; errors are shown inline.
 */
export function OtpStep({ email, resendInSeconds = 60, verify, resend, onChangeEmail, submitLabel = "Verify and continue" }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(resendInSeconds);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = async (value = code) => {
    if (!/^\d{6}$/.test(value) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verify(value);
    } catch (err) {
      setError(errorMessage(err));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const doResend = async () => {
    setError(null);
    try {
      const res = await resend();
      setCooldown(res?.resendInSeconds ?? 60);
      setCode("");
    } catch (err) {
      if (err instanceof ApiError && err.body.retryIn) setCooldown(err.body.retryIn);
      setError(errorMessage(err));
    }
  };

  return (
    <form
      className="flex flex-col gap-5"
      data-testid="otp-step"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-start gap-3 rounded-2xl bg-blue-50 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-sm">
          <MailCheck className="size-5" />
        </span>
        <p className="text-sm leading-relaxed text-slate-600">
          We sent a 6-digit code to <span className="font-bold text-ink" data-testid="otp-email">{email}</span>. It expires in 10
          minutes. Not there? Check your spam or promotions folder.
        </p>
      </div>
      <OtpInput value={code} onChange={setCode} onComplete={submit} disabled={busy} invalid={Boolean(error)} />
      {error ? (
        <p className="-mt-2 text-sm font-semibold text-rose-600" role="alert" data-testid="otp-error">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={!/^\d{6}$/.test(code) || busy} className="h-12 w-full rounded-full bg-brand text-base font-bold shadow-lg shadow-blue-600/25 hover:bg-[#156BBB]" data-testid="otp-submit">
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
        {busy ? "Checking…" : submitLabel}
      </Button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={onChangeEmail} className="font-semibold text-slate-500 hover:text-brand" data-testid="otp-change-email">
          Use a different email
        </button>
        <button
          type="button"
          onClick={doResend}
          disabled={cooldown > 0}
          className="font-semibold text-brand disabled:text-slate-400"
          data-testid="otp-resend"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </form>
  );
}
