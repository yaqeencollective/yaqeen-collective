/**
 * Transactional email templates. Pure functions (unit-tested): data in, { subject, html, text } out.
 * Rules: plain, factual, mobile-friendly (single 600px column, system fonts), accessible (real text, 4.5:1 contrast, descriptive alt,
 * lang attribute, no information carried by colour alone), and NO marketing. Transactional mail never carries promotions or discounts,
 * and never promises a delivery time. The plain-text part is a complete alternative, not a stub.
 */
import site from "../../data/site.json";

export type Mail = { subject: string; html: string; text: string };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const gbpPence = (p: number) => `£${(p / 100).toFixed(2)}`;
const SUPPORT = site.brand.supportEmail;

function shell(o: { title: string; preheader: string; body: string }): string {
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f4;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;">
<tr><td style="background:#000000;padding:24px;text-align:center;"><img src="${SITE}/brand/mark.png" width="56" alt="Yaqeen Collective" style="display:inline-block;border:0;height:auto;"></td></tr>
<tr><td style="padding:32px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#111111;">${o.body}</td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#555555;">
Yaqeen Collective &middot; <a href="mailto:${SUPPORT}" style="color:#111111;">${SUPPORT}</a><br>You are receiving this because of something you did on ${esc(SITE.replace("https://", ""))}. It is not a marketing email.</td></tr>
</table></td></tr></table></body></html>`;
}
const h1 = (t: string) => `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:650;color:#000000;">${esc(t)}</h1>`;
const p = (t: string) => `<p style="margin:0 0 16px;">${t}</p>`;
const btn = (href: string, label: string) => `<p style="margin:24px 0;"><a href="${esc(href)}" style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px;">${esc(label)}</a></p>`;
const small = (t: string) => `<p style="margin:0 0 12px;font-size:14px;color:#555555;">${t}</p>`;

/** HTML text content → plain text: used only for the small helper lines we generate ourselves. */
const plain = (lines: string[]) => lines.join("\n");

export type OrderLine = { title: string; detail?: string; quantity: number; unitPence?: number | null; contents?: string[]; message?: string };
export type OrderMailData = {
  /** Set for paid pre-orders: the confirmation then says the garment is not dispatched yet. */
  preorderNote?: string;
  orderNumber: number; name?: string | null; lines: OrderLine[]; subtotalPence: number; shippingPence: number; discountPence: number; totalPence: number;
  address?: { name?: string; line1?: string; line2?: string; city?: string; postal_code?: string; country?: string } | null;
};

const addressLines = (a: OrderMailData["address"]) => a ? [a.name, a.line1, a.line2, [a.city, a.postal_code].filter(Boolean).join(" "), a.country].filter(Boolean) as string[] : [];

export function orderConfirmation(o: OrderMailData): Mail {
  const hello = o.name ? `Thank you, ${o.name.split(" ")[0]}.` : "Thank you.";
  const rows = o.lines.map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #eeeeee;vertical-align:top;"><strong>${esc(l.title)}</strong>${l.detail ? `<br><span style="color:#555555;">${esc(l.detail)}</span>` : ""}${l.contents?.length ? `<br><span style="color:#555555;">Includes: ${l.contents.map(esc).join(", ")}</span>` : ""}${l.message ? `<br><span style="color:#555555;">Your message: &ldquo;${esc(l.message)}&rdquo;</span>` : ""}<br><span style="color:#555555;">Quantity ${l.quantity}</span></td><td align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid #eeeeee;vertical-align:top;white-space:nowrap;">${l.unitPence != null ? gbpPence(l.unitPence * l.quantity) : ""}</td></tr>`).join("");
  const tot = (label: string, v: string, strong = false) => `<tr><td style="padding:4px 0;${strong ? "font-weight:650;" : "color:#555555;"}">${label}</td><td align="right" style="padding:4px 0;${strong ? "font-weight:650;" : ""}">${v}</td></tr>`;
  const addr = addressLines(o.address);
  const body = h1(o.preorderNote ? `Pre-order #${o.orderNumber} confirmed` : `Order #${o.orderNumber} confirmed`) + p(esc(hello) + (o.preorderNote ? " We have received your payment and your pre-order is confirmed. Your garment has not been made or dispatched yet." : " We have received your payment and your order is confirmed.")) + (o.preorderNote ? p(esc(o.preorderNote)) : "") +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">${tot("Subtotal", gbpPence(o.subtotalPence))}${o.discountPence ? tot("Discount", `&minus;${gbpPence(o.discountPence)}`) : ""}${tot("Delivery", o.shippingPence ? gbpPence(o.shippingPence) : "Free")}${tot("Total paid", gbpPence(o.totalPence), true)}</table>` +
    (addr.length ? `<h2 style="margin:28px 0 8px;font-size:16px;">Delivering to</h2><p style="margin:0 0 16px;">${addr.map(esc).join("<br>")}</p>` : "") +
    p(o.preorderNote ? "We will email you when your order is ready to be sent." : "We will email you again when your order has been sent.") + small(`Questions about your order? Reply to this email or write to <a href="mailto:${SUPPORT}" style="color:#111111;">${SUPPORT}</a> and quote order #${o.orderNumber}.`);
  const text = plain([
    o.preorderNote ? `Pre-order #${o.orderNumber} confirmed` : `Order #${o.orderNumber} confirmed`, "", o.preorderNote ? `${hello} We have received your payment and your pre-order is confirmed. Your garment has not been made or dispatched yet.` : `${hello} We have received your payment and your order is confirmed.`, ...(o.preorderNote ? [o.preorderNote, ""] : []), "",
    ...o.lines.flatMap((l) => [`- ${l.title}${l.detail ? ` (${l.detail})` : ""} x ${l.quantity}${l.unitPence != null ? `  ${gbpPence(l.unitPence * l.quantity)}` : ""}`, ...(l.contents?.length ? [`    Includes: ${l.contents.join(", ")}`] : []), ...(l.message ? [`    Your message: "${l.message}"`] : [])]),
    "", `Subtotal: ${gbpPence(o.subtotalPence)}`, ...(o.discountPence ? [`Discount: -${gbpPence(o.discountPence)}`] : []), `Delivery: ${o.shippingPence ? gbpPence(o.shippingPence) : "Free"}`, `Total paid: ${gbpPence(o.totalPence)}`,
    ...(addr.length ? ["", "Delivering to:", ...addr] : []), "", "We will email you again when your order has been sent.", "", `Questions? Reply to this email or write to ${SUPPORT} and quote order #${o.orderNumber}.`, "", "Yaqeen Collective",
  ]);
  return { subject: `Your Yaqeen Collective order #${o.orderNumber}`, html: shell({ title: `Order #${o.orderNumber}`, preheader: `Order #${o.orderNumber} is confirmed. Total ${gbpPence(o.totalPence)}.`, body }), text };
}

export function shippingUpdate(o: { orderNumber: number; name?: string | null; carrier?: string | null; trackingNumber?: string | null; trackingUrl?: string | null }): Mail {
  const tracking = [o.carrier && `Carrier: ${o.carrier}`, o.trackingNumber && `Tracking number: ${o.trackingNumber}`].filter(Boolean) as string[];
  const body = h1(`Order #${o.orderNumber} is on its way`) + p(`${o.name ? `${esc(o.name.split(" ")[0])}, your` : "Your"} order has been sent.`) +
    (tracking.length ? p(tracking.map(esc).join("<br>")) : "") + (o.trackingUrl ? btn(o.trackingUrl, "Track your parcel") : "") +
    small(`Something not right? Write to <a href="mailto:${SUPPORT}" style="color:#111111;">${SUPPORT}</a> and quote order #${o.orderNumber}.`);
  const text = plain([`Order #${o.orderNumber} is on its way`, "", "Your order has been sent.", ...tracking, ...(o.trackingUrl ? [`Track your parcel: ${o.trackingUrl}`] : []), "", `Something not right? Write to ${SUPPORT} and quote order #${o.orderNumber}.`, "", "Yaqeen Collective"]);
  return { subject: `Your order #${o.orderNumber} has been sent`, html: shell({ title: "Your order has been sent", preheader: `Order #${o.orderNumber} has been sent.`, body }), text };
}

export function contactAcknowledgement(o: { name?: string | null; message: string }): Mail {
  const body = h1("We have your message") + p(`${o.name ? `Thank you, ${esc(o.name.split(" ")[0])}. ` : ""}Your message has reached Yaqeen Collective. A person reads every one.`) +
    `<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #000000;background:#f7f7f7;white-space:pre-wrap;">${esc(o.message.slice(0, 1200))}</blockquote>` +
    small(`${esc(site.brand.supportHours)} Typical reply time: ${esc(site.brand.responseTime)}.`);
  return { subject: "We have received your message", html: shell({ title: "We have your message", preheader: "Your message has reached Yaqeen Collective.", body }), text: plain(["We have your message", "", "Your message has reached Yaqeen Collective. A person reads every one.", "", `> ${o.message.slice(0, 1200)}`, "", site.brand.supportHours, `Typical reply time: ${site.brand.responseTime}.`, "", "Yaqeen Collective"]) };
}

export function wholesaleAcknowledgement(o: { name?: string | null; business?: string | null }): Mail {
  const body = h1("We have your enquiry") + p(`${o.name ? `Thank you, ${esc(o.name.split(" ")[0])}. ` : ""}We have received your wholesale and partnership enquiry${o.business ? ` for ${esc(o.business)}` : ""}. We will be in touch by email.`) + small("This is an acknowledgement only. No pricing, terms or stock have been offered or reserved.");
  return { subject: "We have received your enquiry", html: shell({ title: "We have your enquiry", preheader: "Your wholesale enquiry has reached Yaqeen Collective.", body }), text: plain(["We have your enquiry", "", "We have received your wholesale and partnership enquiry. We will be in touch by email.", "No pricing, terms or stock have been offered or reserved.", "", "Yaqeen Collective"]) };
}

/** For the waiting list: same facts as the plain-text version in lib/email.ts, in the brand frame. */
export function waitlistMail(text: string, subject: string): Mail {
  const paras = text.split("\n\n").map((b) => p(esc(b).replace(/\n/g, "<br>"))).join("");
  return { subject, html: shell({ title: subject, preheader: "No payment has been taken and nothing is reserved.", body: h1(subject) + paras }), text };
}

/** To the owner only. Never contains card data; order numbers and reasons only. */
export function adminAlert(o: { subject: string; lines: string[]; link?: string }): Mail {
  const body = h1(o.subject) + o.lines.map((l) => p(esc(l))).join("") + (o.link ? btn(o.link, "Open in the dashboard") : "");
  return { subject: o.subject, html: shell({ title: o.subject, preheader: o.lines[0] ?? o.subject, body }), text: plain([o.subject, "", ...o.lines, ...(o.link ? ["", o.link] : [])]) };
}

export const SITE_BASE = SITE;
