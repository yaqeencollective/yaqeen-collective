import legal from "../../data/legal.json";

/**
 * Legal pages (privacy, terms, cookies) and the corrected returns/shipping text. They are drafts until the owner sets
 * `approved` in data/legal.json, which is only done after the entity details are filled in. Pure, so it can be tested.
 */
export type LegalSlug = "privacy" | "terms" | "cookies" | "returns" | "shipping";
export type LegalSection = { h?: string; p: string[] };
export type LegalPage = { title: string; kicker: string; description: string; sections: LegalSection[] };

/** Fields that must be filled before the pages may go live. */
export const REQUIRED_ENTITY = ["legalName", "address", "dataContact", "orderRetention", "messageRetention", "lastUpdated"] as const;
/** The privacy notice and free registration do not need a postal address (the notice names a contact email); terms of sale and paid orders do (distance-selling rules need a geographical address). */
export const REQUIRED_FOR_PRIVACY = ["legalName", "dataContact", "orderRetention", "messageRetention", "lastUpdated"] as const;

type Data = { approved: boolean; entity: Record<string, string>; pages: Record<string, LegalPage> };
const data = legal as unknown as Data;

export const NEW_PAGES: LegalSlug[] = ["privacy", "terms", "cookies"];

export function fillEntity(text: string, entity: Record<string, string>): string {
  return text.replace(/\[\[(\w+)\]\]/g, (m, k: string) => (entity[k] ? entity[k] : m));
}

export function unresolvedPlaceholders(page: LegalPage): string[] {
  return [...new Set(JSON.stringify(page).match(/\[\[\w+\]\]/g) ?? [])];
}

export function missingEntity(entity: Record<string, string> = data.entity, keys: readonly string[] = REQUIRED_ENTITY): string[] {
  return keys.filter((k) => !entity[k] || !entity[k].trim());
}

/** The approved page, or null while the text is still a draft (callers then fall back to the existing page or a 404). */
export function legalPage(slug: string, d: Data = data): LegalPage | null {
  if (!d.approved || missingEntity(d.entity, slug === "privacy" || slug === "cookies" ? REQUIRED_FOR_PRIVACY : REQUIRED_ENTITY).length > 0) return null;
  const page = d.pages[slug];
  if (!page) return null;
  return { ...page, sections: page.sections.map((s) => ({ ...s, p: s.p.map((t) => fillEntity(t, d.entity)) })) };
}

/** The privacy notice is approved and complete. `E2E_LEGAL_APPROVED=1` lets the local browser tests exercise the open form; it is ignored in production builds. */
export const legalApproved = (d: Data = data) => (process.env.NODE_ENV !== "production" && process.env.E2E_LEGAL_APPROVED === "1") || (d.approved && missingEntity(d.entity, REQUIRED_FOR_PRIVACY).length === 0);
export const legalDraft = data;
