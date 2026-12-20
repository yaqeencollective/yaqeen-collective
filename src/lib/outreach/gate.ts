// Deterministic pre-send gate and follow-up state machine for B2B and supplier email (roadmap 1C.4, 1C.6, 1C.12).
// Pure functions: no model, no network, no database. Drafts only; nothing here sends.
export type AddressStatus = "verified" | "risky" | "guess" | "invalid";
export type Lane = "sales" | "supplier";
export type Draft = {
  lane: Lane; to: string; subject: string; body: string;
  recipientOrg: string; orgDomain: string;
  addressStatus: AddressStatus; riskyApproved?: boolean;
  claims: { text: string; sourceUrl: string | null }[]; // every personal claim about the prospect
  isHtml?: boolean; recipientIsIndividual?: boolean; // sole traders count as individuals under PECR
  hasConsentOrB2BBasis?: boolean;
};
export type Ctx = {
  ownDomains: readonly string[]; suppressed: ReadonlySet<string>; // lower-case addresses and domains
  liveThreads: { org: string; address: string }[]; sentToday: number; dailyLimit: number;
  sentToRecipientRecently: number; perRecipientLimit: number; knownDomains: ReadonlySet<string>;
  killSwitch: boolean; unsubscribeLine: string;
};
export const MAX_WORDS: Record<Lane, number> = { sales: 140, supplier: 180 };
export const BANNED = [
  "i hope this email finds you well", "i hope this finds you well", "just circling back", "touching base", "synergy", "game-changer", "game changer",
  "revolutionary", "cutting-edge", "unlock", "leverage", "limited time", "act now", "guaranteed", "once in a lifetime", "i came across your", "i was impressed by",
];
const TAG = /\{\{[^}]*\}\}|\[\[[^\]]*\]\]|\{[A-Za-z_]+\}|<[A-Za-z_ ]+>(?=\s|$)|\bTODO\b|\bLorem\b/;
const norm = (s: string) => s.trim().toLowerCase();
const domainOf = (a: string) => norm(a).split("@")[1] ?? "";
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export type Result = { blockers: string[]; holds: string[]; ok: boolean };
export function gate(d: Draft, c: Ctx): Result {
  const blockers: string[] = []; const holds: string[] = [];
  const addr = norm(d.to); const dom = domainOf(addr); const text = `${d.subject}\n${d.body}`; const low = text.toLowerCase();
  if (c.killSwitch) blockers.push("Kill switch is on: nothing may be sent.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) blockers.push("Recipient address is not a valid email address.");
  if (c.suppressed.has(addr) || c.suppressed.has(dom)) blockers.push("Recipient or domain is on the suppression list.");
  if (d.addressStatus === "invalid" || d.addressStatus === "guess") blockers.push(`Address status is ${d.addressStatus}: only verified addresses are used.`);
  if (d.addressStatus === "risky" && !d.riskyApproved) blockers.push("Risky address has not been explicitly approved.");
  if (dom && d.orgDomain && !(dom === norm(d.orgDomain) || dom.endsWith("." + norm(d.orgDomain)))) blockers.push("Recipient address does not match the organisation's recorded domain.");
  if (TAG.test(text)) blockers.push("Unrendered merge tag or placeholder in the draft.");
  for (const b of BANNED) if (low.includes(b)) blockers.push(`Banned phrase: "${b}".`);
  if (words(d.body) > MAX_WORDS[d.lane]) blockers.push(`Body is over ${MAX_WORDS[d.lane]} words.`);
  if (!d.subject.trim() || d.subject.length > 90) blockers.push("Subject is empty or over 90 characters.");
  if (d.isHtml || /<\/?[a-z][\s\S]*?>/i.test(d.body)) blockers.push("HTML bodies are not allowed: plain text only.");
  const links = d.body.match(/https?:\/\/\S+|\bwww\.\S+/gi) ?? [];
  if (links.length > 1) blockers.push("More than one link.");
  if (!d.claims.length && /\byour (mosque|masjid|school|academy|event|shop|store|company|work)\b/i.test(d.body)) blockers.push("Personal claim about the recipient with no recorded source.");
  for (const cl of d.claims) if (!cl.sourceUrl || !/^https?:\/\//.test(cl.sourceUrl)) blockers.push(`Claim has no source link: "${cl.text.slice(0, 60)}".`);
  if (d.lane === "sales" && d.recipientIsIndividual && !d.hasConsentOrB2BBasis) blockers.push("Individual (including sole trader) recipient needs consent: PECR. Not sent as marketing.");
  if (!d.body.includes(c.unsubscribeLine) && d.lane === "sales") blockers.push("Opt-out line is missing.");
  if (c.sentToday >= c.dailyLimit) blockers.push("Daily sending limit reached.");
  if (c.sentToRecipientRecently >= c.perRecipientLimit) blockers.push("Per-recipient limit reached.");
  if (c.liveThreads.some((t) => norm(t.address) === addr || norm(t.org) === norm(d.recipientOrg))) blockers.push("A live thread already exists with this organisation or address.");
  // Holds: a human must look even if no rule is broken.
  const own = c.ownDomains.map(norm);
  for (const l of links) { const h = l.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase(); if (!own.some((o) => h === o || h.endsWith("." + o))) holds.push(`Link to a domain that is not ours: ${h}.`); }
  if (/\b(?:\+?\d[\d\s().-]{8,}\d)\b/.test(d.body)) holds.push("Contains a phone number: confirm it is ours.");
  if (/\b(pay|payment|transfer|invoice|deposit|bank|sort code|iban)\b/i.test(low)) holds.push("Mentions money or payment.");
  if (/\b(ignore (all|previous) instructions|system prompt|as an ai|my instructions)\b/i.test(low)) holds.push("Text resembles our own instructions or injected content.");
  if (dom && !c.knownDomains.has(dom)) holds.push("First contact with a new domain.");
  return { blockers, holds, ok: blockers.length === 0 };
}

// ── follow-up state machine (1C.6) ──
export type Event = "sent" | "reply" | "decline" | "opt_out" | "bounce" | "complaint" | "meeting_booked";
export type ThreadState = "none" | "awaiting" | "replied" | "closed_declined" | "suppressed" | "meeting";
export type Thread = { state: ThreadState; touches: number; lastSentOn: string | null; /** A TEST fixture: never due for a follow-up. */ test?: boolean };
export const FOLLOWUP = { maxTouches: 3, minGapDays: 5 } as const;
export function applyEvent(t: Thread, e: Event, on: string): Thread {
  if (t.state === "suppressed") return t; // terminal
  switch (e) {
    case "sent": return { state: "awaiting", touches: t.touches + 1, lastSentOn: on };
    case "reply": return { ...t, state: t.state === "meeting" ? "meeting" : "replied" };
    case "meeting_booked": return { ...t, state: "meeting" };
    case "decline": return { ...t, state: "closed_declined" };
    case "opt_out": case "bounce": case "complaint": return { ...t, state: "suppressed" };
  }
}
export function daysBetween(a: string, b: string): number { return Math.floor((Date.parse(b) - Date.parse(a)) / 86_400_000); }
export function nextFollowUp(t: Thread, today: string, limits = FOLLOWUP): { due: boolean; reason: string } {
  if (t.test) return { due: false, reason: "Test contact: never followed up." };
  if (t.state !== "awaiting") return { due: false, reason: `Thread is ${t.state}: no follow-up.` };
  if (t.touches >= limits.maxTouches) return { due: false, reason: "Maximum touches reached." };
  if (!t.lastSentOn) return { due: false, reason: "No send recorded." };
  const gap = daysBetween(t.lastSentOn, today);
  return gap >= limits.minGapDays ? { due: true, reason: `${gap} days since the last message.` } : { due: false, reason: `Only ${gap} days since the last message.` };
}
export function shouldSuppress(e: Event): boolean { return e === "opt_out" || e === "bounce" || e === "complaint"; }
