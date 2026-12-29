/** Founder-editable email copy (site_content key config.email_templates). Pure validation here; loading is in email-overrides-load.ts. Only text and safe links are accepted. */
import type { Ctx, TemplateKind } from "./campaign-emails";
export type Override = NonNullable<Ctx["override"]>;
export const EDITABLE = ["subject", "preheader", "headline", "greeting", "body", "ctaLabel", "ctaHref", "footerNote", "heroSrc"] as const;
const MAX: Record<(typeof EDITABLE)[number], number> = { subject: 90, preheader: 140, headline: 90, greeting: 80, body: 2000, ctaLabel: 40, ctaHref: 300, footerNote: 200, heroSrc: 200 };
const OK_LINK = /^(\/[A-Za-z0-9\-._~\/?#=&%]*|https:\/\/(?:www\.)?yaqeencollective\.com(?:\/[A-Za-z0-9\-._~\/?#=&%]*)?)$/;
export function cleanOverride(raw: unknown): { ok: true; value: Override } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Nothing to save." };
  const out: Record<string, string> = {};
  for (const k of EDITABLE) {
    const v = (raw as Record<string, unknown>)[k]; if (v === undefined || v === null || v === "") continue;
    if (typeof v !== "string") return { ok: false, error: `${k} must be text.` };
    const t = v.replace(/\r/g, "").trim(); if (t.length > MAX[k]) return { ok: false, error: `${k} is too long.` };
    if (/<\s*\/?\s*(script|iframe|style|object)/i.test(t)) return { ok: false, error: `${k} contains markup that is not allowed.` };
    if ((k === "ctaHref" || k === "heroSrc") && !OK_LINK.test(t)) return { ok: false, error: `${k} must be a yaqeencollective.com address or a path on this site.` };
    out[k] = t;
  }
  if (out.subject && out.preheader && out.subject.toLowerCase() === out.preheader.toLowerCase()) return { ok: false, error: "Preview text must not repeat the subject." };
  return { ok: true, value: out as Override };
}
export const KIND_LABEL: Record<TemplateKind, string> = { community_confirmation: "Community confirmation", waitlist_confirmation: "Winter registration confirmation", welcome: "Yaqeen List welcome", early_access_invitation: "Early-access invitation", preorder_launch: "Pre-order launch", launch: "Collection launch", back_in_stock: "Restock notification", ramadan: "Ramadan campaign", retention: "Customer retention", review_request: "Review request", reactivation: "Re-engagement" };
