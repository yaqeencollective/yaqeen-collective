/**
 * Community Draw (pure, unit-tested). Built on the giveaway system in community.ts; nothing here touches the database.
 * Entries are recorded by hand by the admin (Instagram username + email). Each is matched to the email community list, checked once for
 * duplicates using normalised keys, verified by eye for a WhatsApp Channel follow, and only then confirmed. Two distinct confirmed entrants
 * are drawn after entries close: one shemagh winner and one kufi winner.
 */
import { randomInt } from "node:crypto";
import { drawWinner } from "./community";

export type DrawStatus = "pending" | "confirmed" | "missing_info" | "duplicate";
export const DRAW_STATUS_LABEL: Record<DrawStatus, string> = { pending: "Pending", confirmed: "Confirmed", missing_info: "Missing information", duplicate: "Duplicate" };

// ── normalisation ──
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Lower-case and trim; drop the "+tag" part everywhere; for Gmail also ignore dots and treat googlemail.com as gmail.com. Returns null for anything that is not an email. */
export function normaliseEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null; const t = raw.trim().toLowerCase(); if (!EMAIL.test(t) || t.length > 254) return null;
  let [local, domain] = t.split("@"); local = local.split("+")[0]; if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, ""); return local ? `${local}@${domain}` : null;
}
/** Instagram usernames are 1 to 30 letters, numbers, dots and underscores, and are case-insensitive. Accepts @name or an instagram.com/name link. */
export function normaliseHandle(raw: unknown): string | null {
  if (typeof raw !== "string") return null; let t = raw.trim().toLowerCase().replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/[/?#].*$/, "").replace(/^@/, "");
  return /^[a-z0-9._]{1,30}$/.test(t) && !/^\.|\.$|\.\./.test(t) ? t : null;
}

// ── matching and classification ──
export type SubscriberLite = { email: string; status?: string | null };
export type CommunityStatus = "subscribed" | "pending" | "unsubscribed" | "bounced";
const RANK: Record<string, number> = { subscribed: 3, pending: 2, unsubscribed: 1, bounced: 0 };
/** What the email list says about this address (information only: it never decides eligibility). The strongest matching record wins. */
export function communityLookup(emailKey: string | null, subscribers: SubscriberLite[]): { onList: boolean; status: CommunityStatus | null } {
  if (!emailKey) return { onList: false, status: null };
  let best: CommunityStatus | null = null;
  for (const s of subscribers) { if (normaliseEmail(s.email) !== emailKey) continue; const st = (["subscribed", "pending", "unsubscribed", "bounced"].includes(String(s.status)) ? s.status : "pending") as CommunityStatus; if (best === null || RANK[st] > RANK[best]) best = st; }
  return { onList: best !== null && best !== "bounced", status: best };
}
/** Matches by normalised email, so Aisha.Khan+yq@Gmail.com finds aishakhan@gmail.com. Only people who are on the list count: a withdrawn address (bounced) does not. */
export function matchCommunity(emailKey: string | null, subscribers: SubscriberLite[]): boolean {
  if (!emailKey) return false; return subscribers.some((s) => s.status !== "bounced" && normaliseEmail(s.email) === emailKey);
}
export type EntryFacts = { emailKey: string | null; igKey: string | null; communityMatch?: boolean; whatsappVerified: boolean };
/**
 * Why an entry cannot be confirmed yet (empty means it can). Eligibility is: Instagram username, email address and a verified WhatsApp Channel follow.
 * Being on the email list is NOT required: marketing consent is separate from entering.
 */
export function confirmBlockers(e: EntryFacts): string[] {
  const b: string[] = [];
  if (!e.igKey) b.push("Add the Instagram username."); if (!e.emailKey) b.push("Add the email address.");
  if (!e.whatsappVerified) b.push("Tick the box once you have checked they follow the WhatsApp Channel.");
  return b;
}
/** The status a fresh or edited entry should have: incomplete entries are "missing information", otherwise "pending" until the admin confirms. Duplicates are decided separately. */
export const baseStatus = (e: { emailKey: string | null; igKey: string | null }): DrawStatus => (e.emailKey && e.igKey ? "pending" : "missing_info");
export type ExistingKeys = { id: string; reference: string; email_key: string | null; ig_key: string | null; draw_status: string };
/** An entry duplicates an earlier one if either normalised key matches a live (non-duplicate) entry. */
export function findDuplicate(keys: { emailKey: string | null; igKey: string | null }, existing: ExistingKeys[], selfId?: string): (ExistingKeys & { reason: "email" | "username" | "both" }) | null {
  for (const x of existing) {
    if (x.id === selfId || x.draw_status === "duplicate") continue; const e = Boolean(keys.emailKey && x.email_key === keys.emailKey), u = Boolean(keys.igKey && x.ig_key === keys.igKey);
    if (e || u) return { ...x, reason: e && u ? "both" : e ? "email" : "username" };
  }
  return null;
}

// ── conditional closing ──
export type CloseRule = { threshold: number; primaryClose: string; fallbackClose: string };
export type FollowerRecord = { followers: number; as_at: string };
export type CloseState = "condition_met" | "awaiting" | "extended" | "awaiting_count";
export const COMMUNITY_DRAW_RULE: CloseRule = { threshold: 100, primaryClose: "2027-01-17T21:00:00Z", fallbackClose: "2027-01-24T21:00:00Z" };  // UK time equals UTC in January
/**
 * Entries close at primaryClose if a recorded count of at least `threshold` was true at or before that moment; otherwise at fallbackClose.
 * Before primaryClose the result is provisional ("awaiting"). After it, with no qualifying count, the giveaway is "extended"... but only once the admin has recorded
 * at least one count dated on or after the day before primaryClose; with no recent count at all it is "awaiting_count" and nothing may be drawn, so a missed record can never
 * silently shorten the entry period.
 */
export function resolveClose(rule: CloseRule, counts: FollowerRecord[], now = new Date()): { closesAt: string; state: CloseState; reached: boolean; latest: FollowerRecord | null } {
  const primary = Date.parse(rule.primaryClose);
  const latest = [...counts].sort((a, b) => Date.parse(b.as_at) - Date.parse(a.as_at))[0] ?? null;
  const reached = counts.some((c) => c.followers >= rule.threshold && Date.parse(c.as_at) <= primary);
  if (reached) return { closesAt: rule.primaryClose, state: "condition_met", reached: true, latest };
  if (now.getTime() < primary) return { closesAt: rule.primaryClose, state: "awaiting", reached: false, latest };
  const checkedNearDeadline = counts.some((c) => Date.parse(c.as_at) >= primary - 36 * 3_600_000);
  return { closesAt: rule.fallbackClose, state: checkedNearDeadline ? "extended" : "awaiting_count", reached: false, latest };
}
/** Plain-English line for the admin screen. */
export function closeSummary(r: ReturnType<typeof resolveClose>, rule: CloseRule): string {
  const uk = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
  if (r.state === "condition_met") return `The Channel reached ${rule.threshold} followers, so entries close ${uk(r.closesAt)}.`;
  if (r.state === "awaiting") return `Entries close ${uk(rule.primaryClose)} if the Channel has ${rule.threshold} followers by then, otherwise ${uk(rule.fallbackClose)}. Record the follower count so the date is settled.`;
  if (r.state === "extended") return `The Channel had not reached ${rule.threshold} followers, so entries close ${uk(r.closesAt)}. This is the final date.`;
  return `The first closing time has passed and no follower count near it is recorded. Record the count (and the date it was true) so the closing date can be settled. Drawing is blocked until then.`;
}
export const entriesOpen = (closesAt: string, now = new Date()) => now.getTime() < Date.parse(closesAt);

// ── the two-prize draw ──
/** First prize and second prize. Two separate winners. */
export const PRIZES = [{ key: "shemagh", label: "Premium Yaqeen shemagh", place: "First prize" }, { key: "kufi", label: "Yaqeen kufi", place: "Second prize" }] as const;
export type Drawable = { id: string; draw_status: string; email_key: string | null; ig_key: string | null; whatsapp_verified: boolean };
/** Only confirmed entries that still satisfy every rule are eligible. One entry per person is guaranteed by the unique keys, and the check here is repeated defensively. */
export function eligibleForDraw<T extends Drawable>(entries: T[]): T[] {
  const seenE = new Set<string>(), seenI = new Set<string>(), out: T[] = [];
  for (const e of entries) {
    if (e.draw_status !== "confirmed" || confirmBlockers({ emailKey: e.email_key, igKey: e.ig_key, whatsappVerified: e.whatsapp_verified }).length) continue;
    if (seenE.has(e.email_key!) || seenI.has(e.ig_key!)) continue; seenE.add(e.email_key!); seenI.add(e.ig_key!); out.push(e);
  }
  return out;
}
/** Draws the shemagh winner, removes them, then draws the kufi winner from everyone else: two distinct people, each draw uniform and recorded. */
export function drawTwo<T extends Drawable>(entries: T[], rand: (n: number) => number = (n) => randomInt(n)) {
  const pool = eligibleForDraw(entries); if (pool.length < PRIZES.length) return null;
  const first = drawWinner(pool, rand)!; const rest = pool.filter((e) => e.id !== first.winner.id); const second = drawWinner(rest, rand)!;
  return { eligible: pool.length, winners: [{ prize: PRIZES[0], entry: first.winner, proof: first.proof }, { prize: PRIZES[1], entry: second.winner, proof: second.proof }] };
}

// ── the giveaway record ──
export const COMMUNITY_DRAW_TERMS = `1. Promoter. This free prize draw is run by Yaqeen Collective ("we", "us"), a sole trader based in the United Kingdom.
2. Eligibility. Open to UK residents aged 18 or over. Not open to anyone connected with running the draw.
3. How to enter. Entry is free and no purchase is necessary. Follow the Yaqeen WhatsApp Channel and send us a direct message on Instagram with the word "community", your Instagram username and an email address. Following the Channel is checked by us by hand. Joining the Yaqeen email community is optional and is never needed to enter. One entry per person; we use your email address and Instagram username to check this.
4. Closing date. Entries close on Sunday 17 January 2027 at 21:00 UK time if the Yaqeen WhatsApp Channel has reached 100 followers by then. If it has not, entries stay open until Sunday 24 January 2027 at 21:00 UK time, which is the final closing date. Entries received after closing are not counted.
5. Prizes. Two separate prizes, each won by a different person. First prize: one premium Yaqeen shemagh. Second prize: one Yaqeen kufi. There is no cash alternative and prizes cannot be transferred. Delivery within the UK is free.
6. Winner selection. After entries close, two different eligible entrants are chosen at random: the first draw chooses the first prize (shemagh) winner and the second draw chooses the second prize (kufi) winner. Entries are checked before the draw: your Instagram username and email address must be complete and your WhatsApp Channel follow must be verified. Incomplete or duplicate entries are not eligible.
7. Winners. We will announce the winners on the Yaqeen WhatsApp Channel and contact them by Instagram direct message. If a winner does not reply within 7 days, we may choose another eligible entrant for that prize.
8. Your information. We use your details only to run this draw, contact the winners and keep a record of it. Entering does not sign you up to any mailing list, and we will not email you marketing because you entered; the email community is a separate, optional choice. Details are kept for up to 3 months after the draw and then erased. See our privacy notice.
9. Not affiliated. This draw is not sponsored, endorsed or administered by Instagram, Meta or WhatsApp.
10. General. We may amend these terms only to fix errors or comply with law, and will say so publicly. Nothing here affects your statutory rights.`;
export const COMMUNITY_DRAW_RECORD = {
  key: "community-draw-1", name: "Yaqeen Community Draw: first giveaway", prize: "First prize: one premium Yaqeen shemagh. Second prize: one Yaqeen kufi. Two winners.", prize_confirmed: false,
  eligibility: "UK residents aged 18 or over.", instructions: "Follow the Yaqeen WhatsApp Channel, then send us the word community on Instagram with your username and an email address. Free to enter. Joining the email community is optional.",
  terms: COMMUNITY_DRAW_TERMS, opens_at: "2026-12-30T09:00:00Z", closes_at: COMMUNITY_DRAW_RULE.primaryClose, entry_limit: 1, keyword: "community", entry_mode: "admin" as const,
  prizes: PRIZES.map((p) => ({ key: p.key, label: p.label })), close_rule: COMMUNITY_DRAW_RULE,
};

// ── phone helpers: paste a DM, copy a reply ──
/** Pulls an email address and an Instagram username out of pasted text, for example a DM: "COMMUNITY aisha@gmail.com" or "@aisha_k aisha@gmail.com". Anything not found is left empty for the admin to type. */
export function parseDm(text: string): { email: string; handle: string } {
  const em = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/.exec(text); const email = em ? em[0] : ""; const rest = email ? text.replace(email, " ") : text;
  const link = /instagram\.com\/([A-Za-z0-9._]{1,30})/i.exec(rest); const at = /(?:^|[\s(])@([A-Za-z0-9._]{1,30})\b/.exec(rest);
  if (link) return { email, handle: link[1].toLowerCase() }; if (at) return { email, handle: at[1].toLowerCase() };
  const words = rest.split(/[\s,;:]+/).filter((w) => /^[A-Za-z0-9._]{3,30}$/.test(w) && !/^(community|entry|enter|giveaway|yaqeen|hi|hello|salam|assalamu|please|thanks)$/i.test(w) && !/^\d+$/.test(w));
  return { email, handle: words.length === 1 ? words[0].toLowerCase() : "" };
}
export type ReplyEntry = { draw_status: string; ig_handle: string | null; email_key: string | null; duplicate_reason?: string | null; whatsapp_verified: boolean };
/** The line about the closing date, true to what is recorded: the first date, the extension, or the condition. */
export function closeLine(state: CloseState | null, rule: CloseRule = COMMUNITY_DRAW_RULE): string {
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" });
  if (state === "condition_met") return `Entries close ${day(rule.primaryClose)} at 21:00 UK time.`;
  if (state === "extended") return `Entries close ${day(rule.fallbackClose)} at 21:00 UK time. That is the final date.`;
  return `Entries close ${day(rule.primaryClose)} at 21:00 UK time if the Channel has reached ${rule.threshold} followers by then, otherwise ${day(rule.fallbackClose)}, the final date.`;
}
/** Ready-to-send Instagram DM for each status. Plain and short. Joining the email community is never mentioned as a requirement. */
export function replyFor(e: ReplyEntry, state: CloseState | null = null, rule: CloseRule = COMMUNITY_DRAW_RULE): { label: string; text: string } {
  const hi = e.ig_handle ? "Assalamu alaykum, thank you for entering." : "Assalamu alaykum, thank you for getting in touch.";
  if (e.draw_status === "confirmed") return { label: "Entry confirmed", text: `You are officially entered into the Yaqeen giveaway: a premium shemagh and a kufi, two winners. ${closeLine(state, rule)} Good luck, and thank you for being here.` };
  if (e.draw_status === "duplicate") return { label: "Already entered", text: `${hi} It looks like you are already entered (${e.duplicate_reason === "email" ? "that email address is already on an entry" : e.duplicate_reason === "username" ? "your Instagram account is already on an entry" : "you are already on our list of entries"}). It is one entry per person, so there is nothing more to do. Good luck!` };
  if (e.draw_status === "missing_info") {
    const need = [!e.ig_handle && "your Instagram username", !e.email_key && "an email address we can contact you on"].filter(Boolean).join(" and ");
    return { label: "Information needed", text: `${hi} To complete your entry please send ${need}. Joining our email community is optional and is not needed to enter.` };
  }
  return { label: "Need the Channel follow", text: `${hi} One last step: please follow our WhatsApp Channel and send a screenshot showing you follow it, so we can confirm your entry. ${closeLine(state, rule)}` };
}
export const WINNER_REPLY = (prize: "shemagh" | "kufi") => `Assalamu alaykum, congratulations! You are one of the two winners of the Yaqeen giveaway and you have won ${prize === "shemagh" ? "first prize: a premium Yaqeen shemagh" : "second prize: a Yaqeen kufi"}. Please reply within 7 days with your name and UK delivery address and we will send it free of charge. Thank you for being part of the community.`;
