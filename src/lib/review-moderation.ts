/**
 * Published moderation criteria (also shown to customers). Reviews are held back ONLY for these reasons, never for being negative.
 * Anything flagged is queued for the founder with the reason; nothing is deleted.
 */
export const CRITERIA = [
  "Contains private information, such as an email address, phone number or postal address.",
  "Contains abuse, threats or hate towards a person or group.",
  "Is spam or advertising, or links to another site.",
  "Is not about a Yaqeen product or the service we provided.",
] as const;
export const NEGATIVE_IS_NOT_A_REASON = "A review is never held back or removed for being critical or for its star rating.";

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d[\s().-]?){9,}/;
const URL = /\b(?:https?:\/\/|www\.)\S+/i;
const POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;

export type Flag = { flagged: boolean; reasons: string[] };
export function screenReview(text: string): Flag {
  const reasons: string[] = [];
  if (EMAIL.test(text)) reasons.push("Looks like it contains an email address");
  if (PHONE.test(text)) reasons.push("Looks like it contains a phone number");
  if (POSTCODE.test(text)) reasons.push("Looks like it contains a postcode");
  if (URL.test(text)) reasons.push("Contains a web link");
  if (/(.)\1{9,}/.test(text)) reasons.push("Repeated characters (possible spam)");
  return { flagged: reasons.length > 0, reasons };
}

/** Display name from what the customer chose. Never the full name unless they typed it as their display name. */
export function displayName(fullName: string, style: "first_initial" | "first_name" | "anonymous"): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (style === "anonymous" || !parts.length) return "Anonymous";
  if (style === "first_name" || parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
