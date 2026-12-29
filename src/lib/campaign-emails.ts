/**
 * Campaign, list and service emails (pure; nothing here sends). Built on the shared design system (email-design.ts) and written to docs/EMAIL_STYLE_GUIDE.md.
 * Rules enforced in code and tests:
 *  - Marketing kinds need recorded marketing consent AND an unsubscribe link, and refuse to render without them.
 *  - Mail a person asked for (registration, early access, the launch of the collection they registered for, restock alerts) is "service": no marketing consent
 *    is needed, but list mail still carries a working unsubscribe link.
 *  - A price, discount, deadline, delivery date or stock figure appears ONLY when the caller passes it in `offer` (verified, activated settings). Never invented.
 *  - A missing first name gives "Assalamu alaykum," with no filler word.
 * Sending is a separate, approval-gated step (Resend for approved/test/owner mail only; Gmail drafts for personal outreach).
 */
import { absolute, renderDesign, SUPPORT_EMAIL, type Cta, type Design, type Row, type Variant } from "./email-design";

export type TemplateKind = "community_confirmation" | "waitlist_confirmation" | "welcome" | "early_access_invitation" | "preorder_launch" | "launch" | "back_in_stock" | "ramadan" | "retention" | "review_request" | "reactivation";
export const MARKETING: TemplateKind[] = ["welcome", "launch", "ramadan", "retention", "reactivation"];
/** Service mail to a list: requested by the person, but it still needs a working unsubscribe link. */
export const SERVICE_LIST: TemplateKind[] = ["early_access_invitation", "preorder_launch", "back_in_stock"];

export type Offer = {
  /** Pence. Only pass values that are verified and activated in the dashboard. */
  preorderPence?: number | null; earlyAccessPence?: number | null; standardPence?: number | null;
  /** For example "Estimated delivery from 1 March 2027". Only when the delivery date is confirmed. */
  delivery?: string | null; sizes?: string[]; colours?: string[];
  /** Real remaining capacity (never a made-up number). Omit to say nothing about scarcity. */
  remaining?: number | null; deadline?: string | null;
};
export type Ctx = {
  firstName?: string | null; collection?: string; product?: string; link?: string | null; unsubscribeUrl: string | null; consent?: boolean;
  colour?: string | null; size?: string | null; offer?: Offer | null; orderUrl?: string | null;
  /** Visual composition: B baseline, C gold headline and logo, D editorial with a detail photograph and gold accents. Default D (approved Yaqeen direction, 28 Dec 2026). */
  variant?: Variant;
  /** True only once the introductory offer's eligibility and redemption are verified and switched on; until then the email makes no promise about it. */
  offerVerified?: boolean;
  /** A new registrant's personal single-use code (standard price only). Only passed on the registration confirmation. */
  /** Community confirmation: the personal confirm link is `link`; these two add the preference centre and, only when the founder has set it, the official WhatsApp Channel. */
  preferencesUrl?: string | null; whatsappUrl?: string | null;
  discount?: { code: string; pence: number; standardPence?: number | null } | null;
  /** Dashboard overrides (admin > Emails). Missing fields fall back to the defaults below. */
  override?: Partial<{ subject: string; preheader: string; headline: string; greeting: string; body: string; ctaLabel: string; ctaHref: string; footerNote: string; heroSrc: string }>;
};

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;
const WINTER = "Winter Collection";
const shownColour = (c?: string | null) => (c === "Charcoal grey" || c === "Grey" ? "Grey" : c === "Navy" || c === "Navy Blue" ? "Navy Blue" : c ?? "");
const COLOUR_KEY = (c?: string | null) => { const k = shownColour(c); return k === "Grey" ? "grey" : k === "Navy Blue" ? "navy" : "black"; };
const CONCEPT = "Concept imagery. Final product photography to follow.";
const heroFor = (c?: string | null, v: Variant = "D") => { const k = shownColour(c) || "Black"; const detail = "hood"; return { src: `/media/email/v2/${v === "B" ? "b" : "h"}-${COLOUR_KEY(c)}.jpg`, alt: `${k} Moroccan hooded djellaba, ${detail} (concept imagery)`, caption: CONCEPT }; };
const detailFor = (c?: string | null, v?: Variant) => (v === "D" ? { src: `/media/email/v2/d-${COLOUR_KEY(c)}.jpg`, alt: `${shownColour(c) || "Black"} Moroccan hooded djellaba, sleeve and cuff detail (concept imagery)` } : null);
const SWATCHES = [["Black", "#0b0b0c", "black"], ["Grey", "#8b9096", "grey"], ["Navy Blue", "#1d3a70", "navy"]] as const;
const swatchesFor = (c?: string | null) => SWATCHES.map(([name, hex]) => ({ name, hex, selected: name === (shownColour(c) || "Black"), href: `${SITE}/winter-drop?colour=${encodeURIComponent(name)}` }));
const greeting = (n?: string | null) => (n && n.trim() && n.trim().toLowerCase() !== "there" ? `Assalamu alaykum ${n.trim()},` : "Assalamu alaykum,");
const link = (c: Ctx, fallback: string) => c.link || fallback;
const unsub = (c: Ctx, label: string) => (c.unsubscribeUrl ? { href: c.unsubscribeUrl, label } : null);
const SIGN = ["JazakAllahu khayran,", "Yaqeen Collective"];
const thank = ["Thank you,", "Yaqeen Collective"];

type Built = { subject: string; design: Omit<Design, "kind" | "title" | "preheader" | "unsubscribe"> & { preheader: string; unsubscribeLabel?: string } };

function priceRows(o: Offer): Row[] {
  const rows: Row[] = [];
  if (o.preorderPence) rows.push({ label: "Pre-order price", value: gbp(o.preorderPence) });
  if (o.earlyAccessPence) rows.push({ label: "Registered early access", value: gbp(o.earlyAccessPence) });
  if (o.standardPence) rows.push({ label: "Planned general price", value: gbp(o.standardPence) });
  if (o.delivery) rows.push({ label: "Estimated delivery", value: o.delivery.replace(/^Estimated delivery:?\s*/i, "").replace(/^from/i, "From") });
  if (o.colours?.length) rows.push({ label: "Colours", value: o.colours.join(", ") });
  if (o.sizes?.length) rows.push({ label: "Sizes", value: o.sizes.join(", ") });
  return rows;
}

const BUILD: Record<TemplateKind, (c: Ctx) => Built> = {
  waitlist_confirmation: (c) => { const v = c.variant ?? "D"; const sel = [shownColour(c.colour), c.size].filter(Boolean).join(" / ");
    return { subject: "You're on the list | The Winter Collection", design: {
      preheader: "Your place on our Winter Collection early-access list is confirmed.", variant: v, hero: heroFor(c.colour, v), label: "The Winter Collection", headline: "You're on the list.", greeting: greeting(c.firstName),
      paragraphs: ["Thank you for joining us ahead of the release of our Moroccan Hooded Djellabas.", ...(c.discount ? [`As a thank you, here is your personal code for ${gbp(c.discount.pence)} off the standard price when the collection is on general sale. It is single use and does not expire. It cannot be combined with pre-order pricing.`] : []), c.offerVerified && c.offer?.earlyAccessPence ? "We'll write to you first when early access opens, with confirmed sizing, release details and your registered early-access price." : "We'll write to you first when early access opens, with confirmed sizing and release details."],
      details: c.discount ? { heading: "Your code", rows: [{ label: "Code", value: c.discount.code }, { label: "Saving", value: `${gbp(c.discount.pence)} off${c.discount.standardPence ? `, so ${gbp(c.discount.standardPence)} becomes ${gbp(Math.max(0, c.discount.standardPence - c.discount.pence))}` : ""}` }, ...(sel ? [{ label: "Your selection", value: sel }] : [])] } : sel ? { heading: "Your selection", rows: [{ label: "", value: sel }, ...(c.offerVerified && c.offer?.earlyAccessPence ? [{ label: "Registered early-access price", value: gbp(c.offer.earlyAccessPence) }] : [])] } : null, detail: detailFor(c.colour, v), swatches: null,
      cta: { label: "Explore the collection", href: `${SITE}/winter-drop${c.colour ? `?colour=${encodeURIComponent(shownColour(c.colour))}` : ""}` }, signoff: SIGN,
      note: "Registration is free. It does not reserve stock or require any payment.", unsubscribeLabel: "Unsubscribe from Winter Collection updates" } }; },
  community_confirmation: (c) => ({ subject: "Confirm your place in the Yaqeen community", design: {
    preheader: "One tap to confirm, then you are on the list.", headline: "One tap to confirm.", greeting: greeting(c.firstName),
    paragraphs: ["Thank you for asking to join the Yaqeen community. Please confirm your email address so we know it is really you.", "Once confirmed, you will hear from us first about new collections, early access and offers. We write sparingly, and you choose what you receive.", ...(c.whatsappUrl ? [`You can also follow the official Yaqeen Collective WhatsApp Channel for announcements: ${SITE}/go/whatsapp/channel?source=email`] : [])],
    cta: c.link ? { label: "Confirm my place", href: c.link } : null, signoff: SIGN,
    note: c.preferencesUrl ? "If this was not you, ignore this email and nothing will happen. You can change what you hear about at any time in your preferences." : "If this was not you, ignore this email and nothing will happen.", unsubscribeLabel: "Unsubscribe" } }),
  welcome: (c) => ({ subject: "Welcome to the Yaqeen List", design: {
    preheader: "First access to new collections, restocks and early offers.", headline: "Welcome to the Yaqeen List.", greeting: greeting(c.firstName),
    paragraphs: ["You'll hear from us when there is something genuinely worth sharing: new collections, restocks and early access.", "We write sparingly, and you can change your mind at any time."],
    cta: { label: "Explore the collection", href: link(c, `${SITE}/shop`) }, signoff: SIGN, unsubscribeLabel: "Unsubscribe from the Yaqeen List" } }),
  early_access_invitation: (c) => { const o = c.offer; return { subject: `Your early access to the ${WINTER}`, design: {
    preheader: "Your private early-access link is ready.", variant: c.variant ?? "D", hero: heroFor(c.colour, c.variant ?? "D"), detail: detailFor(c.colour, c.variant ?? "D"), label: "The Winter Collection", headline: "Your early access is ready.", greeting: greeting(c.firstName),
    paragraphs: [c.link ? "As someone on the Winter Collection list, you can secure a djellaba before general release, using your private link below." : "You asked to hear first, and we will write again as soon as your early-access link is ready.", ...(o?.earlyAccessPence ? [`Your registered early-access price is ${gbp(o.earlyAccessPence)}.`] : [])],
    details: o && priceRows(o).length ? { heading: "Your offer", rows: priceRows(o) } : { heading: "Your preferences", rows: [{ label: "Colour", value: shownColour(c.colour) }, { label: "Size", value: c.size ?? "" }] },
    cta: c.link ? { label: "Get early access", href: c.link } : null, signoff: SIGN, note: o?.deadline ? `Your link is valid until ${o.deadline}.` : "Your link is private to you and can be used once.", unsubscribeLabel: "Unsubscribe from Winter Collection updates" } }; },
  preorder_launch: (c) => { const o = c.offer ?? {}; const v = c.variant ?? "D"; const rem = typeof o.remaining === "number" && o.remaining > 0 && o.remaining <= 10 ? `Only ${o.remaining} remain across all sizes and colours.` : null;
    const rows = priceRows({ ...o, preorderPence: null, standardPence: null }); return { subject: `The ${WINTER} is now open`, design: {
      preheader: "Pre-orders for our Moroccan Hooded Djellabas have started.", variant: v, hero: heroFor(c.colour, v), label: "The Winter Collection", headline: "Your winter collection starts here.", greeting: greeting(c.firstName),
      paragraphs: ["Moroccan Hooded Djellabas, now open for pre-order. Secure your preferred colour and size.", "We will email you as soon as your pre-order ships.", ...(rem ? [rem] : [])],
      price: o.preorderPence ? { label: "Early pre-order price", value: gbp(o.preorderPence), was: o.standardPence ? `Planned general release price ${gbp(o.standardPence)}` : undefined } : null,
      details: rows.length ? { heading: "At a glance", rows } : null, swatches: swatchesFor(c.colour),
      cta: { label: "Secure yours", href: link(c, `${SITE}/winter-drop${c.colour ? `?colour=${encodeURIComponent(shownColour(c.colour))}` : ""}`) },
      secondary: { label: "Find your size", href: `${SITE}/winter-drop#size` }, signoff: SIGN, note: "You are receiving this because you registered for Winter Collection updates.", unsubscribeLabel: "Unsubscribe from Winter Collection updates" } }; },
  launch: (c) => ({ subject: `${c.collection ?? "The new collection"} is now available`, design: {
    preheader: "Available now at yaqeencollective.com.", headline: `${c.collection ?? "The new collection"} is here.`, greeting: greeting(c.firstName),
    paragraphs: [`${c.collection ?? "The new collection"} is now available at yaqeencollective.com.`], cta: { label: "Shop the collection", href: link(c, `${SITE}/shop`) }, signoff: SIGN, unsubscribeLabel: "Unsubscribe from marketing emails" } }),
  back_in_stock: (c) => ({ subject: `${c.product ?? "Your item"} is back in stock`, design: {
    preheader: "You asked us to let you know.", headline: "Back in stock.", greeting: greeting(c.firstName),
    paragraphs: [`You asked us to tell you when ${c.product ?? "this item"} returned. It is available again.`], cta: { label: "View available colours", href: link(c, `${SITE}/shop`) }, signoff: thank,
    note: "You are receiving this because you asked to be told when this item returned.", unsubscribeLabel: "Stop restock emails" } }),
  ramadan: (c) => ({ subject: "Preparing for Ramadan", design: {
    preheader: "Pieces for the month, and gifts to give with intention.", headline: "Preparing for Ramadan.", greeting: greeting(c.firstName),
    paragraphs: ["Ramadan is approaching. We have put together pieces to help you and your family prepare, and gifts to give with intention."], cta: { label: "Explore the collection", href: link(c, `${SITE}/shop`) }, signoff: SIGN, unsubscribeLabel: "Unsubscribe from marketing emails" } }),
  retention: (c) => ({ subject: "Thank you for shopping with Yaqeen", design: {
    preheader: "A quick note, and a person to talk to if you need one.", headline: "Thank you.", greeting: greeting(c.firstName),
    paragraphs: ["If anything about your order or the way it fits could be better, reply to this email and a person will read it.", "We would also be glad to hear what you would like to see next."], cta: { label: "Discover what's new", href: link(c, `${SITE}/shop`) }, signoff: SIGN, unsubscribeLabel: "Unsubscribe from marketing emails" } }),
  review_request: (c) => ({ subject: `How is your ${c.product ?? "order"}?`, design: {
    preheader: "A few honest words help other customers.", headline: `How is your ${c.product ?? "order"}?`, greeting: greeting(c.firstName),
    paragraphs: [`We hope your ${c.product ?? "order"} has arrived and you are happy with it. An honest review helps other customers, and we read every one.`], cta: c.link ? { label: "Write a review", href: c.link } : null, signoff: SIGN, note: "This is a one-off request about an order you placed." } }),
  reactivation: (c) => ({ subject: "Would you still like to hear from us?", design: {
    preheader: "If not, one click stops our emails.", headline: "Still want to hear from us?", greeting: greeting(c.firstName),
    paragraphs: ["It has been a while since we last wrote. If you would still like to hear from us, there is nothing to do.", "If not, the link below stops our emails straight away."], signoff: SIGN, unsubscribeLabel: "Unsubscribe from marketing emails" } }),
};

export function renderEmail(kind: TemplateKind, ctx: Ctx): { ok: true; subject: string; preheader: string; text: string; html: string } | { ok: false; error: string } {
  if (MARKETING.includes(kind) && !ctx.consent) return { ok: false, error: "Marketing email needs recorded marketing consent." };
  if ((MARKETING.includes(kind) || SERVICE_LIST.includes(kind)) && !ctx.unsubscribeUrl) return { ok: false, error: "This email needs an unsubscribe link." };
  const b = BUILD[kind](ctx); const o = ctx.override ?? {};
  const d: Design = {
    ...b.design, variant: b.design.variant, kind: MARKETING.includes(kind) ? "marketing" : "service", title: o.subject || b.subject, preheader: o.preheader || b.design.preheader,
    headline: o.headline || b.design.headline, greeting: o.greeting ?? b.design.greeting, paragraphs: o.body ? o.body.split(/\n{1,}/).map((s) => s.trim()).filter(Boolean) : b.design.paragraphs,
    cta: o.ctaLabel || o.ctaHref ? { label: o.ctaLabel || b.design.cta?.label || "Explore the collection", href: o.ctaHref || b.design.cta?.href || SITE } : b.design.cta,
    note: o.footerNote ?? b.design.note, hero: o.heroSrc ? { src: o.heroSrc, alt: b.design.hero?.alt ?? "Yaqeen Collective" } : b.design.hero,
    unsubscribe: b.design.unsubscribeLabel ? unsub(ctx, b.design.unsubscribeLabel) : null,
  };
  const subject = o.subject || b.subject; if (subject.trim().toLowerCase() === d.preheader.trim().toLowerCase()) return { ok: false, error: "Preview text must not repeat the subject." };
  const r = renderDesign(d);
  return { ok: true, subject, preheader: d.preheader, text: r.text, html: r.html };
}
export { SUPPORT_EMAIL, absolute };
export type { Cta };
