/**
 * Every admin permission, grouped for the role editor. Roles store a list of
 * these keys; "*" means all of them (the owner role).
 */
export const PERMISSION_GROUPS = [
  {
    label: "Overview",
    permissions: [
      { key: "dashboard.view", label: "See the dashboard" },
      { key: "analytics.view", label: "See revenue and analytics" },
    ],
  },
  {
    label: "Students",
    permissions: [
      { key: "students.view", label: "View students" },
      { key: "students.pii", label: "See full email and phone numbers" },
      { key: "students.create", label: "Create student profiles" },
      { key: "students.edit", label: "Edit profiles and tracks" },
      { key: "students.suspend", label: "Suspend accounts and end sessions" },
      { key: "students.grant", label: "Grant and revoke plan access" },
      { key: "students.export", label: "Export students" },
    ],
  },
  {
    label: "Sales",
    permissions: [
      { key: "orders.view", label: "View orders" },
      { key: "orders.refund", label: "Mark orders refunded" },
      { key: "orders.export", label: "Export orders" },
      { key: "leads.view", label: "View leads" },
      { key: "leads.export", label: "Export leads" },
    ],
  },
  {
    label: "Catalogue",
    permissions: [
      { key: "content.view", label: "View courses and lessons" },
      { key: "content.edit", label: "Create, edit and delete content" },
      { key: "plans.view", label: "View plans" },
      { key: "plans.edit", label: "Edit plans and prices" },
    ],
  },
  {
    label: "Website",
    permissions: [{ key: "website.edit", label: "Edit website content (testimonials)" }],
  },
  {
    label: "System",
    permissions: [
      { key: "settings.view", label: "View settings" },
      { key: "settings.edit", label: "Change settings" },
      { key: "team.view", label: "View the admin team" },
      { key: "team.manage", label: "Add admins and change their roles" },
      { key: "roles.manage", label: "Create and edit roles" },
      { key: "audit.view", label: "View the audit log" },
      { key: "audit.export", label: "Export the audit log" },
    ],
  },
];

export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.key));

/** Built-in roles. Owner is fixed; the others are defaults admins may edit. */
export const SYSTEM_ROLES = [
  {
    key: "owner",
    name: "Owner",
    description: "Everything, including the team and roles. Can't be edited.",
    permissions: ["*"],
  },
  {
    key: "admin",
    name: "Admin",
    description: "Runs the platform day to day: everything except managing the team and roles.",
    permissions: ALL_PERMISSIONS.filter((p) => !["team.manage", "roles.manage"].includes(p)),
  },
  {
    key: "support",
    name: "Support",
    description: "Helps students: profiles, access grants, suspensions, orders and leads.",
    permissions: [
      "dashboard.view",
      "students.view",
      "students.pii",
      "students.create",
      "students.edit",
      "students.suspend",
      "students.grant",
      "orders.view",
      "leads.view",
      "plans.view",
    ],
  },
  {
    key: "content",
    name: "Content",
    description: "Builds courses: subjects, chapters, lessons, questions and PDFs.",
    permissions: ["dashboard.view", "content.view", "content.edit"],
  },
];

export const hasPermission = (permissions, key) => Array.isArray(permissions) && (permissions.includes("*") || permissions.includes(key));

/** Expand "*" so the UI can show exactly what a role can do. */
export const expandPermissions = (permissions) => (permissions?.includes("*") ? [...ALL_PERMISSIONS] : (permissions ?? []).filter((p) => ALL_PERMISSIONS.includes(p)));
