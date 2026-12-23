/**
 * Admin access in the UI follows the permissions the server sends with the
 * user (GET /api/auth/me → user.permissions). The API enforces the same
 * permissions; the UI only hides what the server would refuse.
 */

// Older area names used around the UI, mapped to permission keys.
const ALIASES = {
  dashboard: "dashboard.view",
  analytics: "analytics.view",
  students: "students.view",
  content: "content.view",
  plans: "plans.view",
  orders: "orders.view",
  leads: "leads.view",
  settings: "settings.view",
  admins: "team.view",
  team: "team.view",
  roles: "roles.manage",
  audit: "audit.view",
  refund: "orders.refund",
  manageAdmins: "team.manage",
  editSettings: "settings.edit",
};

/** can(user, "students.export") or can(user, "students"). */
export function can(user, permission) {
  if (user?.role !== "admin") return false;
  const key = ALIASES[permission] ?? permission;
  return Array.isArray(user.permissions) && user.permissions.includes(key);
}

/** Display name of the user's role ("Owner", "Counsellor", …). */
export const roleLabel = (user) => user?.roleName ?? ROLE_INFO[user?.adminRole]?.label ?? "Admin";

/** Descriptions for the built-in roles (custom roles carry their own). */
export const ROLE_INFO = {
  owner: { label: "Owner", description: "Everything, including the team and roles." },
  admin: { label: "Admin", description: "Everything except managing the team and roles." },
  support: { label: "Support", description: "Students (profiles, grants, suspensions), orders and leads." },
  content: { label: "Content", description: "Courses, lessons, questions, flashcards and uploads." },
};
