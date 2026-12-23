import { LoaderCircle } from "lucide-react";
import { Navigate, useLocation } from "react-router";
import { homeFor, useAuth } from "@/lib/auth";

export function FullPageSpinner() {
  return (
    <div className="grid min-h-svh place-items-center bg-sky" data-testid="page-loading">
      <LoaderCircle className="size-8 animate-spin text-brand" />
    </div>
  );
}

/** Logged-in users only; `admin` additionally requires an admin account. */
export function RequireAuth({ admin = false, children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageSpinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (admin && user.role !== "admin") return <Navigate to="/app" replace />;
  return children;
}

/** Login/signup pages bounce logged-in users to their home. */
export function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageSpinner />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return children;
}
