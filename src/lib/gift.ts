/**
 * Private creator-gifting helpers (pure, tested). Invite tokens are random and shown ONCE in the link;
 * only their SHA-256 hash is stored, so a database leak cannot reveal working links.
 */
export const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;

export function newToken(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(24))): string {
  return Buffer.from(bytes).toString("base64url");
}
export async function hashToken(token: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type InviteState = "ok" | "claimed" | "expired" | "void" | "invalid";
export function inviteState(inv: { status: string; expires_at: string | null } | null, now = Date.now()): InviteState {
  if (!inv) return "invalid";
  if (inv.status === "claimed") return "claimed";
  if (inv.status === "void") return "void";
  if (inv.expires_at && Date.parse(inv.expires_at) < now) return "expired";
  return inv.status === "issued" ? "ok" : "invalid";
}

export type Address = { name: string; line1: string; line2: string; city: string; postcode: string; country: string; phone: string };
export type ClaimInput = { token: string; handle: string; variantId: string; address: Address; message: string };
export type ClaimResult = { ok: true; value: ClaimInput } | { ok: false; error: string };

const t = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const COUNTRIES = ["GB", "IE", "US", "CA", "AU", "DE", "FR", "NL", "BE", "AE", "SA", "MY", "SG"];

export function parseClaim(raw: unknown): ClaimResult {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const a = (b.address && typeof b.address === "object" ? b.address : {}) as Record<string, unknown>;
  const token = t(b.token, 80);
  if (!TOKEN_RE.test(token)) return { ok: false, error: "This invitation link isn't valid." };
  const handle = t(b.handle, 120), variantId = t(b.variantId, 120);
  if (!handle || !variantId) return { ok: false, error: "Please choose your gift." };
  const address: Address = { name: t(a.name, 120), line1: t(a.line1, 160), line2: t(a.line2, 160), city: t(a.city, 100), postcode: t(a.postcode, 16).toUpperCase(), country: t(a.country, 2).toUpperCase() || "GB", phone: t(a.phone, 24) };
  if (!address.name || !address.line1 || !address.city || !address.postcode) return { ok: false, error: "Please complete your delivery address." };
  if (!COUNTRIES.includes(address.country)) return { ok: false, error: "We can't deliver to that country yet." };
  return { ok: true, value: { token, handle, variantId, address, message: t(b.message, 500) } };
}
