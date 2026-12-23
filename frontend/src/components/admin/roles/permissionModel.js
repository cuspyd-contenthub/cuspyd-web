/**
 * Helpers for the role editor: which permissions depend on which, and short
 * human summaries of a role. Permission keys come from GET /admin/roles
 * (`permissionGroups`), so nothing here hard-codes the full list.
 */

// Dependencies that don't follow the "<area>.view" pattern.
const EXTRA_REQUIRES = {
  "analytics.view": ["dashboard.view"],
  "team.manage": ["team.view"],
  "roles.manage": ["team.view"],
};

/** Flat list of every permission key in the groups. */
export const allKeys = (groups) => groups.flatMap((g) => g.permissions.map((p) => p.key));

/** Map key → label. */
export const labelMap = (groups) => Object.fromEntries(groups.flatMap((g) => g.permissions.map((p) => [p.key, p.label])));

/** Permissions a key needs to be useful (e.g. students.export → students.view). */
export function requiresOf(key, keys) {
  const [area, action] = key.split(".");
  const out = [...(EXTRA_REQUIRES[key] ?? [])];
  const view = `${area}.view`;
  if (action !== "view" && keys.includes(view)) out.push(view);
  return [...new Set(out)].filter((k) => k !== key && keys.includes(k));
}

/** Turn one permission on or off, pulling in what it needs / dropping what needs it. */
export function togglePermission(selected, key, on, keys) {
  const next = new Set(selected);
  if (on) {
    const stack = [key];
    while (stack.length) {
      const k = stack.pop();
      if (next.has(k)) continue;
      next.add(k);
      stack.push(...requiresOf(k, keys));
    }
  } else {
    const stack = [key];
    while (stack.length) {
      const k = stack.pop();
      if (!next.has(k)) continue;
      next.delete(k);
      stack.push(...keys.filter((d) => next.has(d) && requiresOf(d, keys).includes(k)));
    }
  }
  return keys.filter((k) => next.has(k));
}

const AREA_LABELS = {
  dashboard: "Dashboard",
  analytics: "Analytics",
  students: "Students",
  orders: "Orders",
  leads: "Leads",
  content: "Content",
  plans: "Plans",
  settings: "Settings",
  team: "Team",
  roles: "Roles",
  audit: "Audit log",
};

/** "Students: view, grant · Orders: view" style summary, as [{ area, actions[] }]. */
export function summarize(permissions) {
  const byArea = new Map();
  for (const key of permissions) {
    const [area, action] = key.split(".");
    const label = AREA_LABELS[area] ?? area;
    if (!byArea.has(label)) byArea.set(label, []);
    byArea.get(label).push(action === "pii" ? "contact details" : action);
  }
  return [...byArea.entries()].map(([area, actions]) => ({ area, actions }));
}
