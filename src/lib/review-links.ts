import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Secure, order-specific and product-specific review links. Only the SHA-256 of the token is stored, so a database leak reveals no usable link. */
export function newReviewToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const validTokenShape = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{32}$/.test(t);

export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

export type LinkState = "ok" | "expired" | "used" | "suppressed" | "unknown";
/** Whether a stored request can still be used to submit a review. */
export function linkState(req: { status: string; expires_at: string } | null, now: Date): LinkState {
  if (!req) return "unknown";
  if (req.status === "submitted") return "used";
  if (req.status === "suppressed" || req.status === "failed") return "suppressed";
  if (req.status === "expired" || new Date(req.expires_at).getTime() <= now.getTime()) return "expired";
  return "ok";
}

/** Opt-out records hold a hash of the lower-cased address only. */
export const emailHash = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
