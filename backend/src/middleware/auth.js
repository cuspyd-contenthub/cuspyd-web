import { HttpError, forbidden, unauthorized } from "../lib/http.js";
import { hasPermission } from "../lib/permissions.js";

export function sessionCookieOptions(config, maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: maxAgeMs,
  };
}

/** Loads req.user / req.session from the session cookie (or a Bearer token for non-browser clients). */
export function attachUser({ sessionService, config }) {
  return async (req, _res, next) => {
    const bearer = req.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    const token = req.cookies?.[config.sessionCookie] ?? bearer;
    const resolved = await sessionService.resolve(token);
    if (resolved) {
      req.user = resolved.user;
      req.session = resolved.session;
    }
    next();
  };
}

export function requireUser(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

/** Any admin account. Pair with requirePermission for specific actions. */
export function requireAdmin(...args) {
  // Role arguments were replaced by requirePermission(); fail loudly if an old call slips through.
  if (args.length) throw new Error("requireAdmin() takes no arguments — use requirePermission()");
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== "admin") return next(forbidden());
    next();
  };
}

export const can = (user, permission) => user?.role === "admin" && hasPermission(user.permissions, permission);

/** Admin with every listed permission. */
export function requirePermission(...permissions) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== "admin") return next(forbidden());
    const missing = permissions.find((p) => !hasPermission(req.user.permissions, p));
    if (missing) return next(forbidden("Your role doesn't allow this"));
    next();
  };
}

/**
 * Step-up check for sensitive actions (exports): the admin must have confirmed
 * an email code within the last `minutes`. Otherwise 403 { code: "reauth_required" }.
 */
export function requireRecentReauth(minutes = 15) {
  return (req, _res, next) => {
    const at = req.session?.reauthedAt;
    if (at && Date.now() - new Date(at).getTime() < minutes * 60 * 1000) return next();
    next(new HttpError(403, "Please confirm it's you with a code we email you.", { code: "reauth_required" }));
  };
}

/**
 * CSRF guard: browsers send Origin on cross-site writes. Reject writes whose
 * Origin isn't one of ours. Requests without Origin (server-to-server, curl)
 * carry no ambient cookies from a victim's browser, so they're allowed.
 */
export function originCheck(config) {
  const allowed = new Set(config.appOrigins);
  return (req, _res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    if (origin && !allowed.has(origin)) return next(forbidden("Cross-site request blocked"));
    next();
  };
}
