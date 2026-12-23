import { ArrowLeft, CircleCheck } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/Logo";

const POINTS = [
  "Year-wise BDS plans and a full NEET MDS / NExT track",
  "3D video lectures, notes, MCQs, flashcards and tests",
  "Free lessons and daily practice MCQs, no card needed",
];

/** Split screen: brand panel on the left (desktop), form card on the right. */
export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-svh bg-sky lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand via-[#1A70C2] to-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="bg-dots-light absolute inset-0" />
        <div aria-hidden="true" className="absolute -right-32 -top-32 size-96 rounded-full bg-glow/30 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-40 left-1/4 size-96 rounded-full bg-glow/20 blur-3xl" />
        <Link to="/" className="relative w-fit" aria-label="Cuspyd home">
          <Logo height={30} variant="white" />
        </Link>
        <div className="relative max-w-md">
          <h2 className="font-heading text-5xl font-extrabold leading-[1.05] tracking-tight">
            Your complete dental prep, <span className="text-glow">in one app.</span>
          </h2>
          <ul className="mt-8 flex flex-col gap-3">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-blue-50">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-glow" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-blue-100/80">Made by dentists, for dental students.</p>
      </aside>

      <main className="flex min-h-svh flex-col px-4 py-5 sm:px-6 lg:min-h-0">
        {/* Top bar: always a clear way back to the website */}
        <div className="mx-auto flex w-full max-w-md items-center justify-between lg:max-w-none">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full py-2 pr-3.5 pl-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-white hover:text-brand"
            data-testid="auth-back-home"
          >
            <ArrowLeft className="size-4" /> Back to home
          </Link>
          <Link to="/" className="lg:hidden" aria-label="Cuspyd home">
            <Logo height={24} />
          </Link>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center py-8">
          <div className="w-full max-w-md rounded-[2rem] border border-blue-100 bg-white p-6 shadow-[0_30px_70px_-35px_rgba(25,124,214,0.45)] sm:p-8">
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
            {subtitle ? <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p> : null}
            <div className="mt-6">{children}</div>
          </div>
          {footer ? <div className="mt-6 text-center text-sm text-slate-600">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
