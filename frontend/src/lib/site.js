import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** All admin-saved website sections ({ hero: {...}, footer: {...} }), fetched once per visit. */
export function useSiteContent() {
  return useQuery({
    queryKey: ["site"],
    queryFn: async () => (await api.get("/site")).sections,
    staleTime: 60_000,
    retry: 1,
  });
}

const isPlainObject = (v) => v && typeof v === "object" && !Array.isArray(v);

/**
 * Content for one landing section: the built-in `defaults` with whatever an
 * admin saved on top. Empty strings and empty lists fall back to the default,
 * so clearing a field in the admin never leaves a hole on the page.
 * Nested groups (e.g. `heading`) merge field by field.
 */
export function mergeSection(defaults, saved) {
  if (!isPlainObject(saved)) return defaults;
  const out = { ...defaults };
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    out[key] = isPlainObject(value) && isPlainObject(defaults?.[key]) ? mergeSection(defaults[key], value) : value;
  }
  return out;
}

export function useSiteSection(key, defaults) {
  const { data } = useSiteContent();
  return mergeSection(defaults, data?.[key]);
}
