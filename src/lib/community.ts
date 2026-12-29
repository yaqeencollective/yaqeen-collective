/**
 * Yaqeen Community (pure, unit-tested): member details, topic preferences, WhatsApp link rules and giveaway helpers.
 * Four things stay independent and are never inferred from each other: general email marketing consent (subscribers), Winter Collection
 * registration (waitlist_entries), giveaway entry (giveaway_entries) and WhatsApp clicks (community_events, anonymous).
 */
import { randomBytes, randomInt } from "node:crypto";

export const COMMUNITY_CONSENT = {
  version: "2026-12-29.1",
  text: "Yes, email me about new collections, early access, offers and giveaways from Yaqeen Collective. I can change my preferences or unsubscribe at any time.",
};
export const TOPICS = [
  ["collections", "New collections and early access"], ["offers", "Offers and member promotions"], ["giveaways", "Giveaways"],
  ["restocks", "Restocks of products I have looked at"], ["behind_the_scenes", "Behind the scenes"],
] as const;
export type TopicKey = (typeof TOPICS)[number][0];
export const INTERESTS = [["djellaba", "Moroccan djellabas"], ["shemagh", "Shemaghs"], ["kufi", "Kufis"], ["thobe", "Thobes"], ["prayer_mat", "Prayer mats"], ["gifts", "Gifts and gift sets"], ["ramadan", "Ramadan and Eid"]] as const;
const INTEREST_KEYS: string[] = INTERESTS.map(([k]) => k);
const TOPIC_KEYS: string[] = TOPICS.map(([k]) => k);
export const DEFAULT_TOPICS: Record<TopicKey, boolean> = { collections: true, offers: true, giveaways: true, restocks: true, behind_the_scenes: false };

export const cleanInterests = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && INTEREST_KEYS.includes(x)))] : []);
export function cleanTopics(v: unknown): Record<TopicKey, boolean> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(TOPIC_KEYS.map((k) => [k, o[k] === true])) as Record<TopicKey, boolean>;
}
export const cleanName = (v: unknown): string | null => { if (typeof v !== "string") return null; const t = v.trim().replace(/\s+/g, " "); return t.length >= 1 && t.length <= 40 && !/[<>@\d]/.test(t) ? t : null; };
export const cleanText = (v: unknown, max = 40): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max).replace(/[^\w .:/-]/g, "") || null : null);

/** Only official WhatsApp invitation hosts are accepted, so the admin cannot paste a look-alike by accident and nothing is ever invented. */
export const WHATSAPP_CHANNEL_RE = /^https:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]{10,}\/?$/;
export const WHATSAPP_GROUP_RE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,}\/?$/;
export type CommunityConfig = { whatsappChannelUrl: string | null; whatsappGroupUrl: string | null; whatsappFollowers?: number | null; whatsappFollowersAt?: string | null };
export function parseCommunityConfig(raw: unknown): { ok: true; value: CommunityConfig } | { ok: false; error: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (v: unknown, re: RegExp, label: string): string | null | Error => { if (v === undefined || v === null || v === "") return null; const s = String(v).trim(); return re.test(s) ? s.replace(/\/$/, "") : new Error(label); };
  const ch = pick(o.whatsappChannelUrl, WHATSAPP_CHANNEL_RE, "The Channel link must look like https://whatsapp.com/channel/...");
  const gr = pick(o.whatsappGroupUrl, WHATSAPP_GROUP_RE, "The group link must look like https://chat.whatsapp.com/...");
  if (ch instanceof Error) return { ok: false, error: ch.message }; if (gr instanceof Error) return { ok: false, error: gr.message };
  // Followers are typed in by hand from the WhatsApp app (WhatsApp offers no way for the website to read them), dated, and shown as self-reported.
  const fn = o.whatsappFollowers === undefined || o.whatsappFollowers === null || o.whatsappFollowers === "" ? null : Number(o.whatsappFollowers);
  if (fn !== null && !(Number.isInteger(fn) && fn >= 0 && fn <= 10_000_000)) return { ok: false, error: "The follower count must be a whole number." };
  return { ok: true, value: { whatsappChannelUrl: ch, whatsappGroupUrl: gr, whatsappFollowers: fn, whatsappFollowersAt: fn === null ? null : new Date().toISOString().slice(0, 10) } };
}

// ── giveaways ──
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newEntryReference = () => { const b = randomBytes(8); return `YQ-${Array.from(b.subarray(0, 4), (x) => REF_ALPHABET[x % REF_ALPHABET.length]).join("")}${Array.from(b.subarray(4), (x) => REF_ALPHABET[x % REF_ALPHABET.length]).join("")}`; };
export type GiveawayLite = { status: string; opens_at: string | null; closes_at: string | null; prize: string; prize_confirmed: boolean; terms: string; approved_at: string | null };
/** A giveaway can be approved only with a confirmed prize, terms and both dates. */
export function approvalBlockers(g: Pick<GiveawayLite, "prize" | "prize_confirmed" | "terms" | "opens_at" | "closes_at">): string[] {
  const b: string[] = [];
  if (!g.prize.trim()) b.push("Add the prize."); if (!g.prize_confirmed) b.push("Confirm the prize is available.");
  if (g.terms.trim().length < 200) b.push("Add the full terms and conditions."); else if (/\[[^\]]+\]/.test(g.terms)) b.push("Replace every [bracketed] placeholder in the terms."); if (!g.opens_at || !g.closes_at) b.push("Set the opening and closing dates.");
  else if (Date.parse(g.closes_at) <= Date.parse(g.opens_at)) b.push("The closing date must be after the opening date.");
  return b;
}
export const giveawayIsOpen = (g: GiveawayLite, now = new Date()) => g.status === "approved" && Boolean(g.approved_at) && Boolean(g.opens_at && g.closes_at) && Date.parse(g.opens_at as string) <= now.getTime() && now.getTime() < Date.parse(g.closes_at as string);
/** Uniform random winner using the operating system's cryptographic generator. Returns the proof stored with the draw. */
export function drawWinner<T extends { id: string }>(eligible: T[], rand: (n: number) => number = (n) => randomInt(n)): { winner: T; index: number; proof: string } | null {
  if (!eligible.length) return null;
  const sorted = [...eligible].sort((a, b) => (a.id < b.id ? -1 : 1));   // fixed order so the index is reproducible from the stored list
  const index = rand(sorted.length);
  return { winner: sorted[index], index, proof: `crypto.randomInt(${sorted.length}) = ${index}; entries ordered by id; ${new Date().toISOString()}` };
}
