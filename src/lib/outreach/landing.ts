// Personalised outbound landing links (roadmap 1B.2, 1B.5). The link carries only a random token; everything shown comes from a row the founder approved.
// Nothing is offered that is not on that row: no gift, price or stock is ever invented here, and a claim only records interest (no order, no stock hold).
import { TOKEN_RE } from "../gift";
export const KINDS = ["wholesale", "creator_gift", "affiliate", "event_sponsorship", "nikah_gifting", "corporate_gifting"] as const;
export type LinkKind = (typeof KINDS)[number];
export const KIND_LABEL: Record<LinkKind, string> = { wholesale: "Wholesale and institutional enquiry", creator_gift: "Creator gifting", affiliate: "Affiliate partnership", event_sponsorship: "Event sponsorship", nikah_gifting: "Nikah and wedding gifting", corporate_gifting: "Corporate gifting" };
export type Link = { status: string; expires_at: string; kind: LinkKind; gift_handle: string | null; gift_max_qty: number; qty_options: number[]; featured_handles: string[] };
export function linkState(l: Pick<Link, "status" | "expires_at"> | null, now = Date.now()): "ok" | "expired" | "revoked" | "invalid" {
  if (!l) return "invalid"; if (l.status === "revoked") return "revoked"; return Date.parse(l.expires_at) > now ? "ok" : "expired";
}
export type Address = { name: string; line1: string; line2: string; city: string; postcode: string; country: string; phone: string };
export type LeadInput = { token: string; kind: "interest" | "quote_request" | "gift_claim" | "callback"; quantity: number | null; neededBy: string | null; message: string; name: string; email: string; address: Address | null };
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");
export function parseLead(raw: unknown, link: Link, today = new Date().toISOString().slice(0, 10)): { ok: true; value: LeadInput } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>; const e = (error: string) => ({ ok: false as const, error });
  const token = typeof r.token === "string" ? r.token : ""; if (!TOKEN_RE.test(token)) return e("This link is not valid.");
  const kind = r.kind as LeadInput["kind"]; if (!["interest", "quote_request", "gift_claim", "callback"].includes(kind)) return e("Please choose what you would like to do.");
  const email = clean(r.email, 200).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return e("Please enter a valid email address.");
  const name = clean(r.name, 120); if (name.length < 2) return e("Please tell us your name.");
  let quantity: number | null = null;
  if (r.quantity !== undefined && r.quantity !== null && r.quantity !== "") { const q = Number(r.quantity); if (!Number.isInteger(q) || q < 1 || q > 100000) return e("Quantity must be a whole number."); quantity = q; }
  if (kind === "quote_request" && quantity === null) return e("Please tell us roughly how many you need.");
  const nb = clean(r.neededBy, 10); if (nb && (!/^\d{4}-\d{2}-\d{2}$/.test(nb) || nb < today)) return e("The date needed must be today or later.");
  let address: Address | null = null;
  if (kind === "gift_claim") {
    if (!link.gift_handle || link.gift_max_qty < 1) return e("There is no gift on this link.");
    if (quantity === null) quantity = 1; if (quantity > link.gift_max_qty) return e(`This offer is for up to ${link.gift_max_qty}.`);
    const a = (r.address ?? {}) as Record<string, unknown>; address = { name: clean(a.name, 120), line1: clean(a.line1, 120), line2: clean(a.line2, 120), city: clean(a.city, 80), postcode: clean(a.postcode, 12), country: clean(a.country, 2).toUpperCase() || "GB", phone: clean(a.phone, 30) };
    if (!address.name || !address.line1 || !address.city || !address.postcode) return e("Please complete the delivery address.");
  }
  return { ok: true, value: { token, kind, quantity, neededBy: nb || null, message: clean(r.message, 1000), name, email, address } };
}
export const parseLinkCreate = (r: Record<string, unknown>) => {
  const kind = r.kind as LinkKind; if (!KINDS.includes(kind)) return { ok: false as const, error: "Choose a link type." };
  const headline = clean(r.headline, 120); if (headline.length < 5) return { ok: false as const, error: "Headline is required (5 to 120 characters)." };
  const days = Number(r.days ?? 14); if (!Number.isInteger(days) || days < 1 || days > 60) return { ok: false as const, error: "Expiry must be 1 to 60 days." };
  const gm = Number(r.giftMaxQty ?? 0); const gh = clean(r.giftHandle, 120) || null; if (Number.isNaN(gm) || gm < 0 || gm > 20 || (gm > 0) !== Boolean(gh)) return { ok: false as const, error: "A gift needs both an approved product and a quantity (up to 20), or neither." };
  const qty = Array.isArray(r.qtyOptions) ? (r.qtyOptions as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 100000).slice(0, 6) : [];
  const feat = Array.isArray(r.featuredHandles) ? (r.featuredHandles as unknown[]).map((x) => clean(x, 120)).filter(Boolean).slice(0, 6) : [];
  return { ok: true as const, value: { kind, headline, intro: clean(r.intro, 600) || null, days, giftHandle: gh, giftMaxQty: gm, qtyOptions: qty, featuredHandles: feat } };
};
