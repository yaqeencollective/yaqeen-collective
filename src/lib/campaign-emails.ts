/**
 * Email templates (pure; nothing here sends). Every template returns subject, plain text and simple HTML. Rules enforced in code and tests:
 * marketing templates require an unsubscribe link and refuse to render without one; no price, discount figure, delivery date or stock number is
 * ever written (those are private founder settings); the service templates (confirmation, early access for someone who joined) carry the opt-out line too.
 * Sending is a separate, approval-gated step (Resend for approved/test/owner mail only; Gmail drafts for personal outreach).
 */
export type TemplateKind = "waitlist_confirmation" | "early_access_invitation" | "launch" | "back_in_stock" | "ramadan" | "retention" | "review_request" | "reactivation";
export const MARKETING: TemplateKind[] = ["launch", "back_in_stock", "ramadan", "retention", "reactivation"];
export type Ctx = { firstName: string; collection?: string; product?: string; link?: string | null; unsubscribeUrl: string | null; consent?: boolean };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const withThe = (n: string) => (/^the\s/i.test(n) ? n : `the ${n}`);
const OPT = "If you would rather not hear from us, reply STOP and we will not contact you again.";

const BODY: Record<TemplateKind, (c: Required<Pick<Ctx, "firstName">> & Ctx) => { subject: string; lines: string[] }> = {
  waitlist_confirmation: (c) => ({ subject: `You are on the list for ${withThe(c.collection ?? "Winter Collection")}`, lines: [c.firstName === "there" ? "Assalamu alaikum," : `Assalamu alaikum ${c.firstName},`, `Thank you for registering your interest in ${withThe(c.collection ?? "Winter Collection")}. You are on the list. This is free, reserves nothing and commits you to nothing.`, "You asked us to email you about this collection, early access to it and the introductory offer, and that is all we will write to you about unless you also ticked the separate box for general marketing. Every email has an unsubscribe link."] }),
  early_access_invitation: (c) => ({ subject: `Your early access to the ${c.collection ?? "Winter Collection"}`, lines: [`Assalamu alaikum ${c.firstName},`, c.link ? `You asked to hear first. Here is your private early access link, with your exclusive introductory pricing. It is for you alone, works once and expires on a set date: ${c.link}` : "We do not have a purchase link for you yet. We will write again the moment early access opens."] }),
  launch: (c) => ({ subject: `${c.collection ?? "The collection"} is here`, lines: [`Assalamu alaikum ${c.firstName},`, `${c.collection ?? "The collection"} is now available at yaqeencollective.com.`, c.link ? `See it here: ${c.link}` : "Visit yaqeencollective.com to see it."] }),
  back_in_stock: (c) => ({ subject: `${c.product ?? "Your item"} is back in stock`, lines: [`Assalamu alaikum ${c.firstName},`, `You asked us to tell you when ${c.product ?? "this item"} returns. It is back, in limited quantity.`, c.link ? `View it here: ${c.link}` : "Visit yaqeencollective.com."] }),
  ramadan: (c) => ({ subject: "Preparing for Ramadan", lines: [`Assalamu alaikum ${c.firstName},`, "Ramadan is approaching. We have prepared pieces to help you and your family prepare, and gifts to give with intention.", c.link ? `Explore: ${c.link}` : "Visit yaqeencollective.com to explore."] }),
  retention: (c) => ({ subject: "A note from Yaqeen Collective", lines: [`Assalamu alaikum ${c.firstName},`, "Thank you for being one of our customers. If there is anything about your order or the way you wear it we can help with, simply reply to this email.", c.link ? `Our latest: ${c.link}` : ""].filter(Boolean) }),
  review_request: (c) => ({ subject: `How is your ${c.product ?? "order"}?`, lines: [`Assalamu alaikum ${c.firstName},`, `We hope your ${c.product ?? "order"} has arrived and you are happy with it. An honest review helps other customers and helps us improve.`, c.link ? `Leave a review: ${c.link}` : "Reply to this email if you would like to share how it went."] }),
  reactivation: (c) => ({ subject: "It has been a while", lines: [`Assalamu alaikum ${c.firstName},`, "It has been a while since we last wrote. If you would still like to hear from us, there is nothing to do. If not, the link below stops our emails.", c.link ? `See what is new: ${c.link}` : ""].filter(Boolean) }),
};

export function renderEmail(kind: TemplateKind, ctx: Ctx): { ok: true; subject: string; text: string; html: string } | { ok: false; error: string } {
  if (!ctx.firstName.trim()) return { ok: false, error: "First name is required." };
  if (MARKETING.includes(kind) && !ctx.consent) return { ok: false, error: "Marketing email needs recorded marketing consent." };
  if (MARKETING.includes(kind) && !ctx.unsubscribeUrl) return { ok: false, error: "Marketing email needs an unsubscribe link." };
  const b = BODY[kind]({ ...ctx, firstName: ctx.firstName.trim() });
  const foot = [OPT, ...(ctx.unsubscribeUrl ? [`Or unsubscribe here: ${ctx.unsubscribeUrl}`] : [])];
  const text = [...b.lines, "", "Kind regards,", "Yaqeen Collective", "", ...foot].join("\n");
  const html = `<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;color:#111">${b.lines.map((l) => `<p>${esc(l).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</p>`).join("")}<p>Kind regards,<br>Yaqeen Collective</p><p style="color:#666;font-size:12px">${foot.map((l) => esc(l).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')).join("<br>")}</p></div>`;
  return { ok: true, subject: b.subject, text, html };
}
