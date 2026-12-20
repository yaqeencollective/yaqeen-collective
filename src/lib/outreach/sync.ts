// Reply synchronisation (roadmap 1C.2, 1C.6). Pure planner: given fetched messages and the CRM's own contacts, decide what to record.
// Only messages to or from a person already in the CRM (or a bounce naming one) are kept; every other message in the mailbox is ignored and never stored.
import { classifyInbound } from "./crm";
import type { GmailMessage } from "./gmail";
import { MAILBOX } from "./gmail";
import type { Event } from "./gate";
export type KnownContact = { email: string; organisationId: string };
export type Planned = { gmailMessageId: string; threadId: string; organisationId: string; contactEmail: string; direction: "inbound" | "outbound"; subject: string; kind: "message" | "reply" | "decline" | "opt_out" | "bounce" | "complaint" | "meeting"; event: Event | "ambiguous" | null; occurredAt: string };
const addr = (h: string) => (/<([^>]+)>/.exec(h)?.[1] ?? h).trim().toLowerCase();
export function planSync(msgs: GmailMessage[], contacts: KnownContact[], already: ReadonlySet<string>): { plans: Planned[]; ignored: number; needsReview: string[] } {
  const by = new Map(contacts.map((c) => [c.email.toLowerCase(), c])); const plans: Planned[] = []; const needsReview: string[] = []; let ignored = 0;
  for (const m of msgs) {
    if (already.has(m.id)) { ignored++; continue; }
    const from = addr(m.from); const to = m.to.split(",").map(addr);
    let contact = by.get(from); let direction: "inbound" | "outbound" = "inbound";
    if (!contact && from === MAILBOX) { contact = to.map((t) => by.get(t)).find(Boolean); direction = "outbound"; }
    let ev: Event | "ambiguous" | null = null;
    if (!contact && /mailer-daemon|postmaster/.test(from)) { // a bounce names the failed recipient in its body
      const hit = [...by.keys()].find((e) => m.body.toLowerCase().includes(e)); if (hit) { contact = by.get(hit); ev = "bounce"; }
    }
    if (!contact) { ignored++; continue; }
    if (direction === "inbound" && ev === null) ev = classifyInbound({ from: m.from, subject: m.subject, body: m.body, headers: m.headers });
    if (ev === "ambiguous") needsReview.push(m.id);
    const kind = ev === "bounce" ? "bounce" : ev === "opt_out" ? "opt_out" : ev === "complaint" ? "complaint" : ev === "decline" ? "decline" : ev === "meeting_booked" ? "meeting" : direction === "inbound" && ev === "reply" ? "reply" : "message";
    plans.push({ gmailMessageId: m.id, threadId: m.threadId, organisationId: contact.organisationId, contactEmail: contact.email.toLowerCase(), direction, subject: m.subject.slice(0, 200), kind, event: direction === "inbound" ? ev : null, occurredAt: new Date(m.date || Date.now()).toISOString() });
  }
  return { plans, ignored, needsReview };
}
/** What each detected event does to the CRM. Stopping is immediate: suppression for opt-out, bounce and complaint; status for the rest. */
export function effectOf(e: Planned["event"]): { suppress: "opt_out" | "bounce" | "complaint" | null; orgStatus: "suppressed" | "replied" | "meeting" | "lost" | null } {
  switch (e) { case "opt_out": return { suppress: "opt_out", orgStatus: "suppressed" }; case "bounce": return { suppress: "bounce", orgStatus: null }; case "complaint": return { suppress: "complaint", orgStatus: "suppressed" };
    case "decline": return { suppress: null, orgStatus: "lost" }; case "meeting_booked": return { suppress: null, orgStatus: "meeting" }; case "reply": return { suppress: null, orgStatus: "replied" }; default: return { suppress: null, orgStatus: null }; }
}

/**
 * Gmail search queries that find ONLY mail to or from people already in the CRM (in chunks, so a long list never exceeds Gmail's query limit).
 * This replaces "read the last 50 messages in the mailbox": far fewer calls, and nothing unrelated is even fetched.
 */
export function contactQueries(emails: readonly string[], days = 14, chunk = 12): string[] {
  const clean = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)))];
  const out: string[] = [];
  for (let i = 0; i < clean.length; i += chunk) out.push(`newer_than:${days}d -in:spam -in:trash (${clean.slice(i, i + chunk).flatMap((e) => [`from:${e}`, `to:${e}`]).join(" OR ")})`);
  return out;
}
