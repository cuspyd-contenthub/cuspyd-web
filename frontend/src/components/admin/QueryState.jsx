import { AlertTriangle, Lock, LoaderCircle } from "lucide-react";
import { Link } from "react-router";
import { ApiError, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { btn } from "./buttons";

/** Shown instead of a page when the API says 403: the admin's role can't use it. */
export function NoAccess({ message }) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]" data-testid="no-access">
      <span className="mx-auto grid size-11 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
        <Lock className="size-5" />
      </span>
      <h2 className="mt-4 font-heading text-lg font-semibold text-ink">Not available for your role</h2>
      <p className="mt-1 text-sm text-slate-600">{message ?? "Ask an owner if you need access to this area."}</p>
      <Link to="/admin" className={cn(btn.secondary, "mt-5")} data-testid="no-access-home">
        Back to dashboard
      </Link>
    </div>
  );
}

/** Error box with retry. Props: error, onRetry?. Renders <NoAccess/> for 403s. */
export function ErrorState({ error, onRetry }) {
  if (error instanceof ApiError && error.status === 403) return <NoAccess />;
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-rose-100 bg-rose-50/60 px-4 py-8 text-center" role="alert" data-testid="error-state">
      <AlertTriangle className="size-5 text-rose-500" />
      <p className="text-sm font-semibold text-rose-700">{errorMessage(error)}</p>
      {onRetry ? (
        <button type="button" className={btn.secondary} onClick={onRetry} data-testid="error-retry">
          Try again
        </button>
      ) : null}
    </div>
  );
}

/** Centered spinner for whole-card loading. */
export function Spinner({ className = "py-16" }) {
  return (
    <div className={`grid place-items-center ${className}`} data-testid="loading">
      <LoaderCircle className="size-6 animate-spin text-brand" />
    </div>
  );
}

export const isForbidden = (error) => error instanceof ApiError && error.status === 403;
