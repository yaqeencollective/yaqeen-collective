/**
 * Yaqeen email design system. One layout for every email (transactional, service and marketing), email-safe HTML (tables, inline styles, system fonts,
 * real text and real buttons), light and dark mode, a complete plain-text alternative, no raw URLs in the visible HTML. Pure functions.
 * Voice and rules: docs/EMAIL_STYLE_GUIDE.md. Transactional mail never carries promotions; marketing mail always carries a working unsubscribe link.
 */
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
export const SUPPORT_EMAIL = "support@yaqeencollective.com";
export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE}${path.startsWith("/") ? "" : "/"}${path}`);

export type Kind = "transactional" | "service" | "marketing";
export type Row = { label: string; value: string };
export type Cta = { label: string; href: string };
export type Design = {
  kind: Kind;
  /** Browser title and accessibility name. */
  title: string;
  /** Preview text shown beside the subject in the inbox. Must not repeat the subject. */
  preheader: string;
  hero?: { src: string; alt: string; caption?: string } | null;
  headline: string;
  /** Greeting line, already personalised with a sensible fallback ("Assalamu alaykum," when no name). */
  greeting?: string;
  /** Paragraphs of plain text (escaped here). */
  paragraphs: string[];
  /** A labelled summary, for example the customer's preferences or order details. */
  details?: { heading?: string; rows: Row[] } | null;
  cta?: Cta | null;
  secondary?: Cta | null;
  /** Closing line(s) above the sign-off, for example "JazakAllahu khayran,". */
  signoff?: string[];
  /** Short factual note above the footer links (for example "Registration is free and does not reserve stock."). */
  note?: string;
  /** Required for marketing; offered for service mail to someone on a list. Label is shown, the URL is not. */
  unsubscribe?: { href: string; label: string } | null;
};

const CSS = `
body,table,td{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
a{color:inherit}
@media (max-width:620px){.wrap{width:100%!important}.pad{padding-left:22px!important;padding-right:22px!important}.h1{font-size:28px!important;line-height:1.2!important}.btn a{display:block!important}}
@media (prefers-color-scheme:dark){
 .bg{background:#0b0b0b!important}.card{background:#141414!important}.tx{color:#f3f1ec!important}.mu{color:#b4b1aa!important}.hr{border-color:#2a2a2a!important}
 .dt{background:#1b1b1b!important}.btn a{background:#f3f1ec!important;color:#0b0b0b!important}.sec a{color:#f3f1ec!important}}
[data-ogsc] .tx{color:#f3f1ec!important}[data-ogsc] .bg{background:#0b0b0b!important}[data-ogsc] .card{background:#141414!important}
`;

function button(c: Cta): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" class="btn" style="margin:28px 0 8px;"><tr><td style="border-radius:999px;background:#0b0b0b;"><a href="${esc(c.href)}" style="display:inline-block;padding:15px 34px;font-family:${FONT};font-size:16px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;background:#0b0b0b;border:1px solid #0b0b0b;">${esc(c.label)}</a></td></tr></table>`;
}
function detailsTable(d: NonNullable<Design["details"]>): string {
  const rows = d.rows.filter((r) => r.value && r.value.trim()).map((r) => `<tr><td style="padding:9px 14px 9px 0;font-size:14px;color:#6b6862;width:44%;vertical-align:top;" class="mu">${esc(r.label)}</td><td style="padding:9px 0;font-size:15px;font-weight:600;color:#111111;vertical-align:top;" class="tx">${esc(r.value)}</td></tr>`).join("");
  if (!rows) return "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="dt" style="margin:24px 0 8px;background:#f3f1ec;border-radius:12px;"><tr><td style="padding:18px 22px;">${d.heading ? `<div class="mu" style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#6b6862;margin-bottom:6px;">${esc(d.heading)}</div>` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr></table>`;
}

export function renderDesign(d: Design): { html: string; text: string } {
  const tx = `font-family:${FONT};color:#111111;`;
  const hero = d.hero ? `<tr><td style="padding:0;line-height:0;"><img src="${esc(absolute(d.hero.src))}" width="600" alt="${esc(d.hero.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>${d.hero.caption ? `<tr><td class="pad mu" style="padding:10px 44px 0;font-family:${FONT};font-size:12px;color:#6b6862;">${esc(d.hero.caption)}</td></tr>` : ""}` : "";
  const unsub = d.unsubscribe ? `<a href="${esc(d.unsubscribe.href)}" style="color:#6b6862;text-decoration:underline;">${esc(d.unsubscribe.label)}</a>` : "";
  const html = `<!doctype html>
<html lang="en-GB" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(d.title)}</title><style>${CSS}</style></head>
<body class="bg" style="margin:0;padding:0;background:#ebe8e2;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#ebe8e2;">${esc(d.preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#ebe8e2;"><tr><td align="center" style="padding:20px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="wrap card" style="width:600px;max-width:600px;background:#fbfaf7;border-radius:4px;overflow:hidden;">
<tr><td align="center" style="background:#000000;padding:26px 0 24px;"><a href="${esc(SITE)}" style="text-decoration:none;"><img src="${SITE}/brand/mark-email.png" width="46" alt="Yaqeen Collective" style="display:inline-block;border:0;height:auto;"></a></td></tr>
${hero}
<tr><td class="pad tx" style="padding:38px 44px 8px;${tx}">
<h1 class="h1 tx" style="margin:0 0 20px;font-size:30px;line-height:1.18;font-weight:600;letter-spacing:-.01em;${tx}">${esc(d.headline)}</h1>
${d.greeting ? `<p class="tx" style="margin:0 0 14px;font-size:16px;line-height:1.65;${tx}">${esc(d.greeting)}</p>` : ""}
${d.paragraphs.map((p) => `<p class="tx" style="margin:0 0 14px;font-size:16px;line-height:1.65;${tx}">${esc(p)}</p>`).join("\n")}
${d.details ? detailsTable(d.details) : ""}
${d.cta ? button(d.cta) : ""}
${d.secondary ? `<p class="sec" style="margin:10px 0 0;font-size:15px;"><a href="${esc(d.secondary.href)}" style="color:#111111;text-decoration:underline;">${esc(d.secondary.label)}</a></p>` : ""}
${d.signoff?.length ? `<p class="tx" style="margin:28px 0 0;font-size:16px;line-height:1.65;${tx}">${d.signoff.map(esc).join("<br>")}</p>` : ""}
</td></tr>
<tr><td class="pad" style="padding:30px 44px 34px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="hr" style="border-top:1px solid #e3dfd6;padding-top:20px;font-family:${FONT};font-size:13px;line-height:1.7;color:#6b6862;">
${d.note ? `<span class="mu">${esc(d.note)}</span><br>` : ""}
<span class="mu">Yaqeen Collective &middot; <a href="mailto:${SUPPORT_EMAIL}" style="color:#6b6862;">${SUPPORT_EMAIL}</a> &middot; <a href="${SITE}/pages/privacy" style="color:#6b6862;">Privacy notice</a>${unsub ? ` &middot; ${unsub}` : ""}</span>
</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
  const rows = (d.details?.rows ?? []).filter((r) => r.value && r.value.trim());
  const text = [
    d.headline, "",
    ...(d.greeting ? [d.greeting, ""] : []),
    ...d.paragraphs.flatMap((p) => [p, ""]),
    ...(rows.length ? [...(d.details?.heading ? [d.details.heading] : []), ...rows.map((r) => `${r.label}: ${r.value}`), ""] : []),
    ...(d.cta ? [`${d.cta.label}: ${d.cta.href}`, ""] : []),
    ...(d.secondary ? [`${d.secondary.label}: ${d.secondary.href}`, ""] : []),
    ...(d.signoff?.length ? [...d.signoff, ""] : []),
    "--",
    ...(d.note ? [d.note] : []),
    `Yaqeen Collective, ${SUPPORT_EMAIL}`, `Privacy notice: ${SITE}/pages/privacy`,
    ...(d.unsubscribe ? [`${d.unsubscribe.label}: ${d.unsubscribe.href}`] : []),
  ].join("\n");
  return { html, text };
}

/**
 * The same branded frame around ready-made body HTML (used by the transactional order emails, whose bodies carry order tables and addresses).
 * Dark mode recolours the body text and buttons through the `.tb` class.
 */
export function renderFrame(o: { title: string; preheader: string; bodyHtml: string; note?: string }): string {
  const dark = `@media (prefers-color-scheme:dark){.tb,.tb p,.tb td,.tb th,.tb h1,.tb h2,.tb strong,.tb span,.tb li{color:#f3f1ec!important}.tb a{color:#f3f1ec!important}.tb a[style*="background:#000000"]{background:#f3f1ec!important;color:#0b0b0b!important}.tb td[style*="border-bottom"]{border-color:#2a2a2a!important}.tb blockquote{background:#1b1b1b!important}}`;
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(o.title)}</title><style>${CSS}${dark}</style></head>
<body class="bg" style="margin:0;padding:0;background:#ebe8e2;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#ebe8e2;">${esc(o.preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#ebe8e2;"><tr><td align="center" style="padding:20px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="wrap card" style="width:600px;max-width:600px;background:#fbfaf7;border-radius:4px;overflow:hidden;">
<tr><td align="center" style="background:#000000;padding:26px 0 24px;"><a href="${esc(SITE)}" style="text-decoration:none;"><img src="${SITE}/brand/mark-email.png" width="46" alt="Yaqeen Collective" style="display:inline-block;border:0;height:auto;"></a></td></tr>
<tr><td class="pad tb" style="padding:38px 44px 14px;font-family:${FONT};font-size:16px;line-height:1.65;color:#111111;">${o.bodyHtml}</td></tr>
<tr><td class="pad" style="padding:22px 44px 34px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="hr" style="border-top:1px solid #e3dfd6;padding-top:20px;font-family:${FONT};font-size:13px;line-height:1.7;color:#6b6862;">
${o.note ? `<span class="mu">${esc(o.note)}</span><br>` : ""}<span class="mu">Yaqeen Collective &middot; <a href="mailto:${SUPPORT_EMAIL}" style="color:#6b6862;">${SUPPORT_EMAIL}</a> &middot; <a href="${SITE}/pages/privacy" style="color:#6b6862;">Privacy notice</a></span>
</td></tr></table></td></tr></table></td></tr></table></body></html>`;
}
