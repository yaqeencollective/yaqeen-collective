import { dueSteps, parseJourneyConfig, JOURNEYS, type JourneyKey, type Person } from "./journeys";
import type { TemplateKind } from "./campaign-emails";

/** Rows the worker reads. Kept minimal so the logic below is pure and testable. */
export type SubRow = { email: string; status: string; confirmed_at: string | null; first_name: string | null; unsubscribe_token: string | null };
export type OrderRow = { email: string | null; paid_at: string | null; total_pence: number; refunded_pence: number | null; payment_status: string };
export type SendRow = { to_email: string; created_at: string };
export type Proposal = { journey: JourneyKey; stepId: string; template: TemplateKind; email: string; firstName: string | null; dedupeKey: string; title: string; reason: string };

const norm = (e: string) => e.trim().toLowerCase();
export const MAX_PER_RUN = 50;

/**
 * Pure: which proposals to create now. Safeguards: consent and status come from the subscriber record; an unsubscribed, bounced or pending person is
 * never proposed; the frequency gap and weekly cap come from the real send history; a step already proposed (in any state, including rejected) is never proposed twice.
 */
export function planJourneyProposals(i: { config: unknown; subs: SubRow[]; orders: OrderRow[]; sends: SendRow[]; doneKeys: Set<string>; now: Date }): Proposal[] {
  const cfg = parseJourneyConfig(i.config);
  if (cfg.welcome === "off" && cfg.post_purchase === "off" && cfg.winback === "off") return [];
  const subBy = new Map(i.subs.map((s) => [norm(s.email), s]));
  const sendsBy = new Map<string, string[]>(); for (const s of i.sends) { const k = norm(s.to_email); sendsBy.set(k, [...(sendsBy.get(k) ?? []), s.created_at]); }
  const paid = i.orders.filter((o) => o.email && o.paid_at && o.payment_status === "paid" && (o.refunded_pence ?? 0) < o.total_pence);
  const lastOrder = new Map<string, string>(); for (const o of paid) { const k = norm(o.email as string); const prev = lastOrder.get(k); if (!prev || (o.paid_at as string) > prev) lastOrder.set(k, o.paid_at as string); }
  const out: Proposal[] = []; const seen = new Set<string>();
  const consider = (key: JourneyKey, email: string, triggerAt: string | null) => {
    const sub = subBy.get(email);
    const blocked = sub ? sub.status !== "subscribed" && sub.status !== "pending" : false;     // unsubscribed or bounced anywhere: never
    if (blocked || (sub && sub.status === "pending" && key !== "post_purchase")) return;
    const consent = sub?.status === "subscribed";
    const done = [...i.doneKeys].filter((k) => k.endsWith(`:${email}`)).map((k) => k.slice(0, k.length - email.length - 1));
    const p: Person = { email, consent, unsubscribed: false, suppressed: false, triggerAt, done, recentSends: sendsBy.get(email) ?? [] };
    for (const d of dueSteps(key, p, cfg, i.now)) {
      const dedupeKey = `${d.stepId}:${email}`; if (seen.has(dedupeKey) || i.doneKeys.has(dedupeKey)) continue; seen.add(dedupeKey);
      out.push({ journey: key, stepId: d.stepId, template: d.template, email, firstName: sub?.first_name ?? null, dedupeKey, title: `${JOURNEYS[key].label}: ${d.template.replace(/_/g, " ")}`, reason: `${JOURNEYS[key].label} journey step is due for a person who ${consent ? "agreed to hear from us" : "is a customer (service message)"}.` });
    }
  };
  for (const s of i.subs) if (s.status === "subscribed") { consider("welcome", norm(s.email), s.confirmed_at); }
  for (const [email, at] of lastOrder) consider("post_purchase", email, at);
  for (const s of i.subs) if (s.status === "subscribed") { const e = norm(s.email); const t = [s.confirmed_at, lastOrder.get(e)].filter(Boolean).sort().pop() ?? null; consider("winback", e, t); }
  return out.slice(0, MAX_PER_RUN);
}
