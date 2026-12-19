/** Wholesale / partnership enquiry validation (pure, tested). Marketing consent is NEVER implied. */
import { EMAIL_RE } from "./newsletter";

export const PRODUCT_INTERESTS = ["Shemaghs", "Kufis", "Thobes", "Winter farwas (coming)", "Prayer essentials", "Gifting boxes", "Something else"] as const;
export const AUDIENCES = ["Masjid", "Islamic school or institution", "University society", "Retailer", "Wedding or nikah", "Conference or event", "Muslim-owned business", "Gifting for an organisation", "Other"] as const;
export const QUANTITIES = ["10–24", "25–49", "50–99", "100–249", "250+"] as const;

export type Enquiry = {
  name: string; organisation: string; email: string; audience: string;
  products: string[]; quantity: string; neededBy: string | null; notes: string; marketingOptIn: boolean;
};
export type EnquiryResult = { ok: true; value: Enquiry } | { ok: false; error: string };

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseEnquiry(raw: unknown, today = new Date()): EnquiryResult {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim() !== "") return { ok: false, error: "Invalid request." }; // honeypot
  const name = s(b.name, 120), organisation = s(b.organisation, 160), email = s(b.email, 254).toLowerCase();
  if (!name) return { ok: false, error: "Please tell us your name." };
  if (!organisation) return { ok: false, error: "Please tell us your organisation." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid business email." };
  const products = (Array.isArray(b.products) ? b.products : []).filter((p): p is string => typeof p === "string" && (PRODUCT_INTERESTS as readonly string[]).includes(p));
  if (!products.length) return { ok: false, error: "Choose at least one product of interest." };
  const quantity = s(b.quantity, 20);
  if (!(QUANTITIES as readonly string[]).includes(quantity)) return { ok: false, error: "Choose an approximate quantity." };
  const audience = (AUDIENCES as readonly string[]).includes(s(b.audience, 60)) ? s(b.audience, 60) : "Other";
  let neededBy: string | null = null;
  const d = s(b.neededBy, 10);
  if (d) {
    const t = Date.parse(d);
    if (Number.isNaN(t)) return { ok: false, error: "That delivery date isn't valid." };
    if (t < today.getTime() - 86_400_000) return { ok: false, error: "The delivery date can't be in the past." };
    neededBy = d;
  }
  return { ok: true, value: { name, organisation, email, audience, products, quantity, neededBy, notes: s(b.notes, 2000), marketingOptIn: b.marketingOptIn === true } };
}
