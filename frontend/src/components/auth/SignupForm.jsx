import { LoaderCircle, Mail, Smartphone, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { AuthField } from "@/components/auth/AuthField";
import { HANDS_ON, TrackPicker, interestLabel, trackFromInterest } from "@/components/auth/TrackPicker";
import { Button } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/api";
import { normalizePhone, suggestEmail, validateEmail, validateName } from "@/lib/validation";

const validators = {
  name: (v) => validateName(v.name),
  email: (v) => validateEmail(v.email),
  phone: (v) => (v.phone.trim() ? normalizePhone(v.phone).error : "Enter your mobile number"),
  track: (v) => (!v.track ? "Choose what you're preparing for" : v.track === "bds" && !v.bdsYear ? "Pick your BDS year" : null),
};

/**
 * Details step of signup (landing dialog and /signup page).
 * Fields validate when you leave them and again on submit; errors clear as you fix them.
 * "Hands-on" isn't an account track, so it calls onHandsOn (a lead) instead of onSubmit.
 */
export function SignupForm({ initial = {}, includeHandsOn = false, planName, onSubmit, onHandsOn, onLoginInstead, submitLabel = "Continue" }) {
  const [values, setValues] = useState({
    name: initial.name ?? "",
    email: initial.email ?? "",
    phone: initial.phoneRaw ?? "",
    ...(initial.track ? { track: initial.track, bdsYear: initial.bdsYear ?? null } : trackFromInterest(initial.interest)),
  });
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const refs = { name: useRef(null), email: useRef(null), phone: useRef(null), track: useRef(null) };

  const errorFor = (key) => serverErrors[key] ?? (touched[key] ? validators[key](values) : null);
  const set = (key, value) => {
    setValues((v) => ({ ...v, [key]: value }));
    setServerErrors((e) => ({ ...e, [key]: undefined }));
    setFormError(null);
  };
  // Only flag a field on blur once something was typed in it; empty fields are flagged on submit.
  const blur = (key) => () => {
    if (String(values[key] ?? "").trim()) setTouched((t) => ({ ...t, [key]: true }));
  };
  const emailSuggestion = !errorFor("email") ? suggestEmail(values.email) : null;

  const submit = async (event) => {
    event.preventDefault();
    setTouched({ name: true, email: true, phone: true, track: true });
    const firstInvalid = Object.keys(validators).find((key) => validators[key](values));
    if (firstInvalid) {
      refs[firstInvalid].current?.focus?.() ?? refs[firstInvalid].current?.scrollIntoView({ block: "center" });
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const details = {
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: normalizePhone(values.phone).value,
        phoneRaw: values.phone,
      };
      if (values.track === HANDS_ON) {
        await onHandsOn?.({ ...details, interest: "Hands-on program" });
      } else {
        await onSubmit({ ...details, track: values.track, bdsYear: values.bdsYear, interest: interestLabel(values) });
      }
    } catch (err) {
      if (err instanceof ApiError && err.body.fields) {
        setServerErrors(Object.fromEntries(Object.entries(err.body.fields).map(([k, v]) => [k === "bdsYear" ? "track" : k, v[0]])));
      } else if (err instanceof ApiError && err.code === "account_exists") {
        setFormError("account_exists");
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" data-testid="trial-form" noValidate>
      <AuthField
        ref={refs.name}
        label="Full name"
        icon={UserRound}
        value={values.name}
        onChange={(e) => set("name", e.target.value)}
        onBlur={blur("name")}
        error={errorFor("name")}
        placeholder="e.g. Riya Sen"
        autoComplete="name"
        autoCapitalize="words"
        data-testid="trial-form-name-input"
      />

      <AuthField
        ref={refs.email}
        label="Email"
        icon={Mail}
        type="email"
        inputMode="email"
        value={values.email}
        onChange={(e) => set("email", e.target.value)}
        onBlur={blur("email")}
        error={errorFor("email")}
        hint={emailSuggestion ? null : "We'll send a 6-digit code here to verify it's you."}
        placeholder="you@college.edu"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        data-testid="trial-form-email-input"
      />
      {emailSuggestion ? (
        <p className="-mt-2.5 text-[13px] text-amber-700" data-testid="email-suggestion">
          Did you mean{" "}
          <button type="button" className="font-bold underline underline-offset-2" onClick={() => set("email", emailSuggestion)}>
            {emailSuggestion}
          </button>
          ?
        </p>
      ) : null}

      <AuthField
        ref={refs.phone}
        label="Mobile number"
        icon={Smartphone}
        prefix={values.phone.trim().startsWith("+") ? null : "+91"}
        type="tel"
        inputMode="tel"
        value={values.phone}
        onChange={(e) => set("phone", e.target.value.replace(/[^\d+\s()-]/g, ""))}
        onBlur={blur("phone")}
        error={errorFor("phone")}
        hint="For class updates and account recovery. Outside India? Start with + and your country code."
        placeholder="98765 43210"
        autoComplete="tel-national"
        maxLength={20}
        data-testid="trial-form-phone-input"
      />

      <div ref={refs.track} tabIndex={-1} className="outline-none">
        <TrackPicker
          value={{ track: values.track, bdsYear: values.bdsYear }}
          onChange={(next) => {
            setValues((v) => ({ ...v, ...next }));
            setServerErrors((e) => ({ ...e, track: undefined }));
          }}
          includeHandsOn={includeHandsOn}
          error={errorFor("track")}
        />
      </div>

      {planName ? (
        <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-semibold text-brand" data-testid="trial-form-plan-pill">
          {"Plan selected: "}
          {planName}
        </p>
      ) : null}

      {formError === "account_exists" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert" data-testid="signup-account-exists">
          You already have an account with this email.{" "}
          <button type="button" onClick={() => onLoginInstead?.(values.email.trim())} className="font-bold underline underline-offset-2">
            Log in instead
          </button>
        </div>
      ) : formError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
          {formError}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={busy}
        data-testid="trial-form-submit-button"
        className="mt-1 h-12 w-full rounded-full bg-brand text-base font-bold shadow-lg shadow-blue-600/25 hover:bg-[#156BBB]"
      >
        {busy ? (
          <>
            <LoaderCircle className="size-4 animate-spin" />
            {values.track === HANDS_ON ? " Saving…" : " Sending code…"}
          </>
        ) : values.track === HANDS_ON ? (
          "Register interest"
        ) : (
          submitLabel
        )}
      </Button>
      <p className="text-center text-xs leading-relaxed text-slate-500">
        By continuing you agree to Cuspyd's{" "}
        <a href="/#top" className="font-semibold text-slate-600 underline underline-offset-2 hover:text-brand">
          Terms
        </a>{" "}
        and{" "}
        <a href="/#top" className="font-semibold text-slate-600 underline underline-offset-2 hover:text-brand">
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
