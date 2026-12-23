import { expandPermissions } from "../lib/permissions.js";

export const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  phone: u.phone,
  role: u.role,
  adminRole: u.adminRole ?? null,
  roleName: u.roleName ?? null,
  permissions: u.role === "admin" ? expandPermissions(u.permissions) : [],
  track: u.track,
  bdsYear: u.bdsYear,
  createdAt: u.createdAt,
});

export const publicPlan = (p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  blurb: p.blurb,
  bdsCoverage: p.bdsCoverage,
  coversMds: p.coversMds,
  unlocks: p.unlocks,
  features: p.features,
  priceMonthly: p.priceMonthly,
  priceAnnual: p.priceAnnual,
  popular: p.popular,
});
