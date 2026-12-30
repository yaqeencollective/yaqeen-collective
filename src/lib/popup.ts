/**
 * Welcome pop-up (pure, unit-tested). One reusable component, configured in Admin > Growth > Pop-up, for giveaways, Ramadan campaigns,
 * exclusive offers and collection launches. Nothing here reads the database; the loader and the admin API call these helpers.
 * Principles: never interrupt buying, never repeat after dismissal, count impressions, dismissals, WhatsApp link clicks and giveaway entries
 * separately, and never call a click a follower.
 */
export const POPUP_KINDS = [["giveaway", "Giveaway"], ["ramadan", "Ramadan campaign"], ["offer", "Exclusive offer"], ["launch", "Collection launch"]] as const;
export type PopupKind = (typeof POPUP_KINDS)[number][0];
export type PopupStatus = "draft" | "live" | "paused";
export type PopupPhase = "milestone" | "giveaway";

export type PopupConfig = {
  status: PopupStatus; kind: PopupKind; campaign: string; phase: PopupPhase;
  /** Two short lines, separated by a line break. */
  headline: string; unlockLine: string; supportLine: string; ctaLabel: string; detailsLabel: string; laterLabel: string;
  /** Copy used once the draw is the thing to promote (the milestone is reached and you have switched the phase). {milestone} becomes the follower target. */
  giveawayHeadline: string; giveawayUnlockLine: string; giveawayCtaLabel: string;
  milestone: number; giveawayKey: string; detailsHref: string;
  ctaTarget: "whatsapp_channel" | "custom"; ctaHref: string;
  delaySeconds: number; scrollPercent: number; dismissDays: number; clickedDays: number;
  quietPaths: string[];
};
const PRESET_BASE = { laterLabel: "Maybe later", detailsLabel: "Giveaway details" };
export const DEFAULT_POPUP: PopupConfig = {
  ...PRESET_BASE, status: "draft", kind: "giveaway", campaign: "first-giveaway", phase: "milestone",
  headline: "Win a shemagh.\nAnd a kufi.", unlockLine: "Unlocks at {milestone} WhatsApp followers.", supportLine: "Beneficial reminders. Exclusive offers. Early access.",
  ctaLabel: "Join the WhatsApp Channel", giveawayHeadline: "Win a shemagh.\nAnd a kufi.", giveawayUnlockLine: "The giveaway is open. Free to enter.", giveawayCtaLabel: "See how to enter",
  milestone: 100, giveawayKey: "community-draw-1", detailsHref: "/giveaway/community-draw-1", ctaTarget: "whatsapp_channel", ctaHref: "",
  delaySeconds: 5, scrollPercent: 30, dismissDays: 7, clickedDays: 30,
  quietPaths: ["/checkout", "/cart", "/admin", "/r/", "/giveaway", "/community", "/whatsapp", "/links", "/account", "/orders", "/api"],
};
/** Starting points for the other campaigns the same pop-up serves. Copy only: links and timing stay as set. */
export const POPUP_PRESETS: Record<PopupKind, Partial<PopupConfig>> = {
  giveaway: {},
  ramadan: { kind: "ramadan", campaign: "ramadan", headline: "Ramadan is close.\nPrepare with us.", unlockLine: "Preparation, gifting and reminders.", supportLine: "Beneficial reminders. Early access. Eid gifting, ahead of the rush.", ctaLabel: "Join the WhatsApp Channel", detailsLabel: "See what is coming" },
  offer: { kind: "offer", campaign: "member-offer", headline: "Members first.\nAlways.", unlockLine: "Free to join.", supportLine: "Exclusive offers. Early access. Beneficial reminders.", ctaLabel: "Join the WhatsApp Channel", detailsLabel: "How it works" },
  launch: { kind: "launch", campaign: "collection-launch", headline: "First sight\nof what is next.", unlockLine: "New collections, Channel first.", supportLine: "Early access. Restocks. Beneficial reminders.", ctaLabel: "Join the WhatsApp Channel", detailsLabel: "See the collection" },
};

const str = (v: unknown, max: number, fallback: string) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : fallback);
const int = (v: unknown, lo: number, hi: number, fallback: number) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : fallback; };
const path = (v: unknown, fallback: string) => (typeof v === "string" && /^\/[A-Za-z0-9/_\-.?=&#%]*$/.test(v.trim()) && !v.includes("//") ? v.trim().slice(0, 200) : fallback);
const slug = (v: unknown, fallback: string) => (typeof v === "string" && /^[a-z0-9][a-z0-9-]{1,39}$/.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : fallback);
const _unusedImage = (v: unknown): { src: string; alt: string } | null => { const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>; const src = typeof o.src === "string" && /^\/media\/[A-Za-z0-9/_\-.]+\.(webp|png|jpe?g|avif)$/i.test(o.src) ? o.src : null; return src ? { src, alt: str(o.alt, 120, "") } : null; };

/** Accepts anything, returns a safe full config: unknown fields dropped, text trimmed and limited, links limited to this site, numbers bounded. A missing or broken value falls back to the default. */
export function parsePopupConfig(raw: unknown): PopupConfig {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>; const d = DEFAULT_POPUP;
  const quiet = Array.isArray(o.quietPaths) ? o.quietPaths.filter((p): p is string => typeof p === "string" && /^\/[A-Za-z0-9/_\-.]*$/.test(p)).slice(0, 30) : null;
  return {
    status: o.status === "live" || o.status === "paused" ? o.status : "draft",
    kind: POPUP_KINDS.some(([k]) => k === o.kind) ? (o.kind as PopupKind) : d.kind, campaign: slug(o.campaign, d.campaign), phase: o.phase === "giveaway" ? "giveaway" : "milestone",
    headline: str(o.headline, 70, d.headline) || d.headline, unlockLine: str(o.unlockLine, 60, d.unlockLine), supportLine: str(o.supportLine, 100, d.supportLine),
    ctaLabel: str(o.ctaLabel, 40, d.ctaLabel) || d.ctaLabel, detailsLabel: str(o.detailsLabel, 30, d.detailsLabel), laterLabel: str(o.laterLabel, 24, d.laterLabel) || d.laterLabel,
    giveawayHeadline: str(o.giveawayHeadline, 70, d.giveawayHeadline) || d.giveawayHeadline, giveawayUnlockLine: str(o.giveawayUnlockLine, 60, d.giveawayUnlockLine), giveawayCtaLabel: str(o.giveawayCtaLabel, 40, d.giveawayCtaLabel) || d.giveawayCtaLabel,
    milestone: int(o.milestone, 1, 1_000_000, d.milestone), giveawayKey: o.giveawayKey === "" ? "" : slug(o.giveawayKey, d.giveawayKey),
    detailsHref: path(o.detailsHref, d.detailsHref), ctaTarget: o.ctaTarget === "custom" ? "custom" : "whatsapp_channel", ctaHref: o.ctaTarget === "custom" ? path(o.ctaHref, "") : "",
    delaySeconds: int(o.delaySeconds, 0, 120, d.delaySeconds), scrollPercent: int(o.scrollPercent, 0, 100, d.scrollPercent), dismissDays: int(o.dismissDays, 1, 365, d.dismissDays), clickedDays: int(o.clickedDays, 1, 365, d.clickedDays),
    quietPaths: quiet ?? d.quietPaths,
  };
}

/** Never interrupt buying or the pages that already ask the same question. Always quiet: checkout, bag, admin and the API, whatever the settings say. */
const ALWAYS_QUIET = ["/checkout", "/cart", "/admin", "/api"];
export function popupBlockedPath(pathname: string, quiet: string[]): boolean {
  const p = pathname.split("?")[0]; return [...ALWAYS_QUIET, ...quiet].some((q) => p === q || p.startsWith(q.endsWith("/") ? q : `${q}/`) || p.startsWith(q));
}
export type PopupMemory = { dismissedAt?: number; clickedAt?: number; shownAt?: number };
/** Not again for `dismissDays` after a dismissal or `clickedDays` after the join tap. Shown but ignored (page left) counts as a dismissal after one day, so it never nags on every page. */
export function popupDue(m: PopupMemory | null, now: number, cfg: Pick<PopupConfig, "dismissDays" | "clickedDays">): boolean {
  if (!m) return true; const day = 86_400_000;
  if (m.clickedAt && now - m.clickedAt < cfg.clickedDays * day) return false;
  if (m.dismissedAt && now - m.dismissedAt < cfg.dismissDays * day) return false;
  if (m.shownAt && !m.dismissedAt && !m.clickedAt && now - m.shownAt < day) return false;
  return true;
}
/** Copy for the current phase: before the milestone the pop-up asks for the follow; after you switch it, it points to the giveaway. */
const fill = (t: string, cfg: Pick<PopupConfig, "milestone">) => t.replace(/\{milestone\}/g, String(cfg.milestone));
export function popupCopy(cfg: PopupConfig) {
  return cfg.phase === "giveaway" && cfg.kind === "giveaway"
    ? { headline: cfg.giveawayHeadline, unlock: fill(cfg.giveawayUnlockLine, cfg), cta: cfg.giveawayCtaLabel, ctaKind: "details" as const }
    : { headline: cfg.headline, unlock: fill(cfg.unlockLine, cfg), cta: cfg.ctaLabel, ctaKind: "primary" as const };
}
/** The tracked link behind the main button: logged by /go/whatsapp as a link click (never a follower), tagged with the campaign. */
export const popupCtaHref = (cfg: Pick<PopupConfig, "ctaTarget" | "ctaHref" | "campaign">) => (cfg.ctaTarget === "custom" && cfg.ctaHref ? cfg.ctaHref : `/go/whatsapp/channel?source=popup&campaign=${encodeURIComponent(cfg.campaign)}`);

export type PopupStats = { impressions: number; dismissals: number; detailsClicks: number; whatsappLinkClicks: number; entries: number | null };
/** Plain rates for the admin screen. Clicks are link taps, so these are click rates, never follower conversion. */
export const popupRates = (s: PopupStats) => ({ dismissRate: s.impressions ? s.dismissals / s.impressions : null, clickRate: s.impressions ? s.whatsappLinkClicks / s.impressions : null, detailsRate: s.impressions ? s.detailsClicks / s.impressions : null });
