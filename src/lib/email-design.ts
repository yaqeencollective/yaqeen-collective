/**
 * Yaqeen email design system v2: one dark editorial layout for every email. Pure black ground, soft-white type, one white pill button, no cards or boxes.
 * Photography is pre-blended into the black ground inside the image files themselves (bottom and top fades baked in, edge pixels exactly #000000), so it
 * never depends on CSS masks or background removal in the client. The logo is a transparent PNG (soft white). All text, prices and buttons are real HTML.
 * Email-safe: tables, inline styles, system-font fallbacks, 600px responsive, plain-text alternative, no raw URLs in visible HTML.
 * Voice and rules: docs/EMAIL_STYLE_GUIDE.md. Transactional mail never carries promotions; marketing mail always carries a working unsubscribe link.
 */
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
export const SUPPORT_EMAIL = "support@yaqeencollective.com";
export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const FONT = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif";
export const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE}${path.startsWith("/") ? "" : "/"}${path}`);
const DARK = { bg: "#000000", alt: "#0A0A0A", charcoal: "#141414", text: "#F5F5F5", soft: "#B5B5B5", muted: "#A9A9A9", line: "#303030", gold: "#C9AE78", btnBg: "#F5F5F5", btnText: "#000000", mark: "mark-email-gold.png" };
/** Refined Heritage ivory theme (docs/BRAND_HERITAGE.md): used for heroless marketing and service mail; dark stays for photographic and transactional mail. */
const IVORY = { bg: "#E7DDC8", alt: "#E0D5BD", charcoal: "#D9CDB2", text: "#0D0D0D", soft: "#3B372F", muted: "#716759", line: "#C4B89D", gold: "#7A6230", btnBg: "#0D0D0D", btnText: "#E7DDC8", mark: "mark-email-dark.png" };
let C: typeof DARK = DARK;

export type Kind = "transactional" | "service" | "marketing";
export type Row = { label: string; value: string };
export type Cta = { label: string; href: string };
/** B immersive cinematic baseline, C gold headline and logo, D editorial with gold accents and a detail photograph. */
export type Theme = "dark" | "ivory";
export type Variant = "B" | "C" | "D";
export type Design = {
  kind: Kind; title: string;
  /** Defaults to ivory for heroless marketing and service mail, dark otherwise. */
  theme?: Theme;
  /** Preview text shown beside the subject in the inbox. Must not repeat the subject. */
  preheader: string;
  variant?: Variant;
  hero?: { src: string; alt: string; caption?: string } | null;
  /** D: a second, quieter detail photograph below the selection. */
  detail?: { src: string; alt: string } | null;
  /** Small uppercase editorial label above the headline, for example "THE WINTER COLLECTION". */
  label?: string;
  headline: string;
  greeting?: string;
  paragraphs: string[];
  /** A quiet labelled summary (no box): the customer's selection or the product facts. */
  details?: { heading?: string; rows: Row[] } | null;
  /** One large figure, for example the pre-order price. */
  price?: { label: string; value: string; was?: string } | null;
  /** Colour previews for variant C: real colour names with a swatch; `selected` is ringed. */
  swatches?: { name: string; hex: string; selected?: boolean; href?: string }[] | null;
  cta?: Cta | null; secondary?: Cta | null;
  signoff?: string[]; note?: string;
  unsubscribe?: { href: string; label: string } | null;
};

const CSS = `
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
img{-ms-interpolation-mode:bicubic}
@media (max-width:620px){.wrap{width:100%!important}.pad{padding-left:28px!important;padding-right:28px!important}.h1{font-size:29px!important;line-height:1.14!important}.p-big{font-size:44px!important}.btn a{display:block!important;text-align:center!important}.hero{width:100%!important;height:auto!important}}
@media (prefers-color-scheme:light){.keep{background:#000000!important}}
`;
const HEAD = (title: string) => `<!doctype html>
<html lang="en-GB" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(title)}</title><style>${CSS}</style></head>`;
const PRE = (t: string) => `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#000000;">${esc(t)}${"&nbsp;&zwnj;".repeat(40)}</div>`;
const logo = (top: number) => `<tr><td align="center" class="keep" bgcolor="${C.bg}" style="background:${C.bg};padding:${top}px 0 22px;"><a href="${esc(SITE)}" style="text-decoration:none;"><img src="${SITE}/brand/${C.mark}" width="62" alt="Yaqeen Collective" style="display:block;border:0;height:auto;width:62px;color:${C.gold};font-family:${FONT};font-size:13px;"></a></td></tr>`;
const label = (t: string, gold: boolean) => `<div style="font-family:${FONT};font-size:12px;line-height:1.4;font-weight:500;letter-spacing:.18em;text-transform:uppercase;color:${gold ? C.gold : C.muted};margin:0 0 14px;">${esc(t)}</div>`;

function button(c: Cta): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" class="btn" style="margin:30px 0 6px;"><tr><td bgcolor="${C.btnBg}" style="border-radius:999px;background:${C.btnBg};"><a href="${esc(c.href)}" style="display:inline-block;padding:17px 38px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;letter-spacing:.01em;color:${C.btnText};text-decoration:none;border-radius:999px;background:${C.btnBg};">${esc(c.label)}</a></td></tr></table>`;
}
const hr = `<div style="height:1px;line-height:1px;background:${C.line};font-size:1px;">&nbsp;</div>`;
function details(d: NonNullable<Design["details"]>, tone: string = C.text): string {
  const rows = d.rows.filter((r) => r.value && r.value.trim()); if (!rows.length) return "";
  if (rows.every((r) => !r.label)) return `<div style="margin:30px 0 4px;">${hr}${d.heading ? `<div style="padding:18px 0 6px;font-family:${FONT};font-size:11px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;color:${C.muted};">${esc(d.heading)}</div>` : '<div style="height:14px;line-height:14px;font-size:1px;">&nbsp;</div>'}${rows.map((r) => `<div style="padding:0 0 16px;font-family:${FONT};font-size:20px;line-height:1.35;font-weight:500;letter-spacing:-.005em;color:${tone};">${esc(r.value)}</div>`).join("")}${hr}</div>`;
  return `<div style="margin:30px 0 4px;">${hr}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0;">${d.heading ? `<tr><td colspan="2" style="padding:18px 0 4px;font-family:${FONT};font-size:11px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;color:${C.muted};">${esc(d.heading)}</td></tr>` : ""}${rows.map((r, i) => `<tr><td style="padding:${i === 0 && !d.heading ? 18 : 8}px 14px 8px 0;font-family:${FONT};font-size:14px;color:${C.soft};width:44%;vertical-align:top;">${esc(r.label)}</td><td style="padding:${i === 0 && !d.heading ? 18 : 8}px 0 8px;font-family:${FONT};font-size:16px;font-weight:500;color:${C.text};vertical-align:top;">${esc(r.value)}</td></tr>`).join("")}</table><div style="height:10px;line-height:10px;font-size:1px;">&nbsp;</div>${hr}</div>`;
}
const priceBlock = (p: NonNullable<Design["price"]>) => `<div style="margin:26px 0 4px;"><div style="font-family:${FONT};font-size:11px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;color:${C.muted};">${esc(p.label)}</div><div class="p-big" style="font-family:${FONT};font-size:52px;line-height:1.05;font-weight:600;letter-spacing:-.025em;color:${C.text};margin-top:8px;">${esc(p.value)}</div>${p.was ? `<div style="font-family:${FONT};font-size:14px;color:${C.soft};margin-top:8px;">${esc(p.was)}</div>` : ""}</div>`;
const swatchRow = (s: NonNullable<Design["swatches"]>) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 2px;"><tr>${s.map((x) => `<td style="padding:0 18px 0 0;vertical-align:top;"><a href="${esc(x.href ?? SITE)}" style="text-decoration:none;display:block;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="30" height="30" bgcolor="${x.hex}" style="width:30px;height:30px;border-radius:15px;background:${x.hex};border:${x.selected ? "2px solid " + C.text : "1px solid #3a3a3a"};font-size:1px;line-height:1px;">&nbsp;</td></tr></table><div style="font-family:${FONT};font-size:12px;color:${x.selected ? C.text : C.soft};margin-top:8px;">${esc(x.name)}</div></a></td>`).join("")}</tr></table>`;

function foot(d: { note?: string; unsubscribe?: { href: string; label: string } | null }): string {
  const u = d.unsubscribe ? ` &middot; <a href="${esc(d.unsubscribe.href)}" style="color:${C.muted};text-decoration:underline;">${esc(d.unsubscribe.label)}</a>` : "";
  return `<tr><td class="pad keep" bgcolor="${C.bg}" style="background:${C.bg};padding:34px 44px 44px;"><div style="height:1px;line-height:1px;background:${C.line};font-size:1px;margin-bottom:20px;">&nbsp;</div><div style="font-family:${FONT};font-size:12px;line-height:1.75;color:${C.muted};">${d.note ? `${esc(d.note)}<br>` : ""}Yaqeen Collective &middot; <a href="mailto:${SUPPORT_EMAIL}" style="color:${C.muted};text-decoration:underline;">${SUPPORT_EMAIL}</a> &middot; <a href="${SITE}/pages/privacy" style="color:${C.muted};text-decoration:underline;">Privacy notice</a>${u}</div></td></tr>`;
}
const wrapDoc = (title: string, pre: string, rows: string) => `${HEAD(title)}
<body class="keep" bgcolor="${C.bg}" style="margin:0;padding:0;background:${C.bg};">${PRE(pre)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="keep" bgcolor="${C.bg}" style="background:${C.bg};"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="wrap keep" bgcolor="${C.bg}" style="width:600px;max-width:600px;background:${C.bg};">
${rows}
</table></td></tr></table></body></html>`;

export function renderDesign(d: Design): { html: string; text: string } {
  const ivory = (d.theme ?? (!d.hero && d.kind !== "transactional" ? "ivory" : "dark")) === "ivory";
  C = ivory ? (IVORY as typeof DARK) : DARK;
  try { const r = renderDesignInner(d); return ivory ? { ...r, html: r.html.replace(/@media \(prefers-color-scheme:light\)\{\.keep\{background:#000000!important\}\}/, "").replace('content="dark light"', 'content="light"').replace('supported-color-schemes" content="light"', 'supported-color-schemes" content="light"') } : r; } finally { C = DARK; }
}
function renderDesignInner(d: Design): { html: string; text: string } {
  const v = d.variant ?? "D";
  const heroImg = d.hero ? `<tr><td class="keep" bgcolor="${C.bg}" style="padding:0;line-height:0;font-size:0;background:${C.bg};"><img class="hero" src="${esc(absolute(d.hero.src))}" width="600" alt="${esc(d.hero.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${C.soft};font-family:${FONT};font-size:14px;"></td></tr>${d.hero.caption ? `<tr><td class="pad keep" bgcolor="${C.bg}" style="padding:6px 44px 18px;background:${C.bg};font-family:${FONT};font-size:11px;line-height:1.5;color:${C.muted};">${esc(d.hero.caption)}</td></tr>` : ""}` : "";
  const sw = d.swatches?.length ? swatchRow(d.swatches) : "";
  const body = `<tr><td class="pad keep" bgcolor="${C.bg}" style="padding:${d.hero ? 4 : 30}px 44px 8px;background:${C.bg};font-family:${FONT};color:${C.text};">
${d.label ? label(d.label, v === "D") : ""}${v === "D" ? `<div style="width:34px;height:1px;background:${C.gold};line-height:1px;font-size:1px;margin:0 0 18px;">&nbsp;</div>` : ""}
<h1 class="h1" style="margin:0 0 18px;font-family:${FONT};font-size:34px;line-height:1.12;font-weight:600;letter-spacing:-.02em;color:${v === "C" ? C.gold : C.text};">${esc(d.headline)}</h1>
${d.greeting ? `<p style="margin:0 0 14px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.text};">${esc(d.greeting)}</p>` : ""}
${d.paragraphs.map((p, i) => `<p style="margin:0 0 14px;font-family:${FONT};font-size:16px;line-height:1.6;color:${i === 0 ? C.text : C.soft};">${esc(p)}</p>`).join("\n")}
${d.price ? priceBlock(d.price) : ""}${d.details ? details(d.details, v === "D" ? C.gold : C.text) : ""}${d.detail ? "</td></tr>" + `<tr><td class="keep" bgcolor="${C.bg}" style="padding:8px 0 0;line-height:0;font-size:0;background:${C.bg};"><img class="hero" src="${esc(absolute(d.detail.src))}" width="600" alt="${esc(d.detail.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${C.soft};font-family:${FONT};font-size:14px;"></td></tr><tr><td class="pad keep" bgcolor="${C.bg}" style="padding:0 44px 8px;background:${C.bg};font-family:${FONT};color:${C.text};">` : ""}${sw}
${d.cta ? button(d.cta) : ""}${d.secondary ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:14px;"><a href="${esc(d.secondary.href)}" style="color:${C.soft};text-decoration:underline;">${esc(d.secondary.label)}</a></p>` : ""}
${d.signoff?.length ? `<p style="margin:34px 0 0;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.text};">${v === "D" && d.signoff.length > 1 ? `${esc(d.signoff[0])}<br><span style="color:${C.gold};">${d.signoff.slice(1).map(esc).join("<br>")}</span>` : d.signoff.map(esc).join("<br>")}</p>` : ""}
</td></tr>`;
  const html = wrapDoc(d.title, d.preheader, `${logo(34)}${heroImg}${body}${foot(d)}`);
  const rows = (d.details?.rows ?? []).filter((r) => r.value && r.value.trim());
  const text = [
    ...(d.label ? [d.label.toUpperCase()] : []), d.headline, "",
    ...(d.greeting ? [d.greeting, ""] : []), ...d.paragraphs.flatMap((p) => [p, ""]),
    ...(d.price ? [`${d.price.label}: ${d.price.value}`, ...(d.price.was ? [d.price.was] : []), ""] : []),
    ...(rows.length ? [...(d.details?.heading ? [d.details.heading] : []), ...rows.map((r) => (r.label ? `${r.label}: ${r.value}` : r.value)), ""] : []),
    ...(d.cta ? [`${d.cta.label}: ${d.cta.href}`, ""] : []), ...(d.secondary ? [`${d.secondary.label}: ${d.secondary.href}`, ""] : []),
    ...(d.signoff?.length ? [...d.signoff, ""] : []), "--", ...(d.note ? [d.note] : []),
    `Yaqeen Collective, ${SUPPORT_EMAIL}`, `Privacy notice: ${SITE}/pages/privacy`, ...(d.unsubscribe ? [`${d.unsubscribe.label}: ${d.unsubscribe.href}`] : []),
  ].join("\n");
  return { html, text };
}

/** Recolours ready-made light order-email body HTML into the dark palette (order tables, addresses, buttons) so receipts match the brand. */
function darken(h: string): string {
  return h.replace(/background:#000000;color:#ffffff/g, "@@BTN@@")
    .replace(/color:#111111/g, `color:${C.text}`).replace(/color:#000000/g, `color:${C.text}`).replace(/color:#555555/g, `color:${C.soft}`)
    .replace(/#eeeeee/g, C.line).replace(/background:#f7f7f7/g, `background:${C.charcoal}`).replace(/border-left:3px solid #000000/g, `border-left:3px solid ${C.soft}`)
    .replace(/@@BTN@@/g, "background:#F7F7F7;color:#000000");
}
/** The branded dark frame around ready-made body HTML (order, pre-order, dispatch, refund, contact and wholesale mail). */
export function renderFrame(o: { title: string; preheader: string; bodyHtml: string; note?: string }): string {
  const body = `<tr><td class="pad keep" bgcolor="${C.bg}" style="padding:20px 44px 14px;background:${C.bg};font-family:${FONT};font-size:16px;line-height:1.6;color:${C.text};">${darken(o.bodyHtml)}</td></tr>`;
  return wrapDoc(o.title, o.preheader, `${logo(40)}${body}${foot({ note: o.note })}`);
}
