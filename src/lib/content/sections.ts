import type { Section, SectionType } from "./types";

export const SECTION_TYPES: SectionType[] = ["hero", "brand", "statement", "feature", "products", "collections", "values", "occasions", "reviews", "trust", "community", "winter", "closing"];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/**
 * Validates a dashboard-supplied section list. Unknown types, disabled sections and
 * entries missing their required text are dropped, so a bad row can never break the homepage.
 */
export function normalizeSections(raw: unknown): Section[] {
  if (!Array.isArray(raw)) return [];
  const out: Section[] = [];
  raw.forEach((s, i) => {
    if (!isObj(s)) return;
    const type = str(s.type) as SectionType | undefined;
    if (!type || !SECTION_TYPES.includes(type) || s.enabled === false) return;
    const id = str(s.id) ?? `${type}-${i}`;
    const needsHeading = type === "hero" || type === "feature" || type === "products" || type === "closing";
    if (needsHeading && !str(s.heading)?.trim()) return;
    if (type === "statement" && !str(s.text)?.trim()) return;
    if (type === "products" && !str(s.collection)) return;
    if ((type === "collections" || type === "values" || type === "occasions" || type === "trust") && !Array.isArray(s.items)) return;
    out.push({ ...(s as object), id, type } as Section);
  });
  return out;
}
