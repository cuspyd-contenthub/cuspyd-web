/** Display state of an access record: current / scheduled / expired / revoked. */
export function entitlementState(e) {
  if (e.status === "revoked") return "revoked";
  const now = new Date();
  if (new Date(e.startsAt) > now) return "scheduled";
  return new Date(e.endsAt) > now ? "current" : "expired";
}
