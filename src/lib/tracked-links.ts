/** Trackable community links by acquisition source. Pure: builds public URLs only; nothing here reads or sends personal data. */
export const LINK_SOURCES = [
  ["instagram", "Instagram"], ["tiktok", "TikTok"], ["whatsapp", "WhatsApp posts"], ["packaging", "Packaging insert"], ["business_card", "Business card"],
  ["creator", "Creator or partner"], ["mosque", "Mosque or organisation"], ["email", "Email"], ["snapchat", "Snapchat"],
] as const;
export const LINK_TARGETS = [["community", "Join the community (email)"], ["whatsapp", "WhatsApp Channel (tracked click)"], ["links", "Link-in-bio page"], ["winter", "Winter Collection page"]] as const;
const slug = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
export function trackedUrl(site: string, target: string, source: string, campaign = "", extra = ""): string | null {
  const s = LINK_SOURCES.find(([k]) => k === source)?.[0]; if (!s) return null;
  const base = site.replace(/\/$/, ""); const c = slug(campaign); const q = new URLSearchParams({ source: s === "business_card" || s === "packaging" ? "qr" : s === "instagram" || s === "tiktok" || s === "snapchat" ? "social" : s === "whatsapp" ? "whatsapp" : "community" });
  q.set("utm_source", s); q.set("utm_medium", s === "packaging" || s === "business_card" ? "print" : s === "email" ? "email" : "social"); if (c) { q.set("campaign", c); q.set("utm_campaign", c); } if (extra) q.set("ref", slug(extra));
  switch (target) {
    case "community": return `${base}/community?${q}`;
    case "links": return `${base}/links?${q}`;
    case "winter": return `${base}/winter-drop?${q}`;
    case "whatsapp": { const w = new URLSearchParams({ source: s }); if (c) w.set("campaign", c); return `${base}/go/whatsapp/channel?${w}`; }
    default: return null;
  }
}
