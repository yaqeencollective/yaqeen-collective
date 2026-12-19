// Pure logic for the sales and procurement CRM (roadmap 1C.3, 1C.4, 1C.7 to 1C.11). No I/O, no model, no invented figures.
// Every number comes from a recorded quote or evidence row; anything missing is reported as missing, never guessed.
import type { Draft, Event, Lane } from "./gate";

// ── evidence-based qualification (1C.3) ──
export type Segment = "masjid" | "academy" | "event" | "nikah_wedding" | "retailer" | "corporate_gifting" | "creator" | "other";
export type Evidence = { fact: string; sourceUrl: string; inferred: boolean; signal?: "audience" | "gifting_occasion" | "buys_apparel" | "uk_based" | "contact_published" | "recent_activity" };
const WEIGHT: Record<NonNullable<Evidence["signal"]>, number> = { audience: 20, gifting_occasion: 25, buys_apparel: 20, uk_based: 15, contact_published: 10, recent_activity: 10 };
export function qualify(evidence: Evidence[]): { score: number; status: "disqualified" | "research_more" | "qualified"; reasons: string[]; missing: string[] } {
  const valid = evidence.filter((e) => /^https?:\/\//.test(e.sourceUrl) && !e.inferred && e.signal); // inferences never score
  const seen = new Set<string>(); let score = 0; const reasons: string[] = [];
  for (const e of valid) { if (seen.has(e.signal!)) continue; seen.add(e.signal!); score += WEIGHT[e.signal!]; reasons.push(`${e.signal}: ${e.fact} (${e.sourceUrl})`); }
  const missing = (Object.keys(WEIGHT) as (keyof typeof WEIGHT)[]).filter((k) => !seen.has(k));
  const status = !seen.has("uk_based") && valid.length >= 2 ? "disqualified" : score >= 55 && seen.has("contact_published") ? "qualified" : "research_more";
  return { score, status, reasons, missing };
}

// ── personalised drafts from evidence only (1C.4) ──
export type Framework = "prospecting" | "follow_up" | "supplier_enquiry" | "sample_request" | "wholesale_enquiry";
export type DraftInput = { framework: Framework; contactName: string | null; orgName: string; senderName: string; ownDomain: string; optOutLine: string; evidence: Evidence[]; ask: string; product?: string; qty?: number };
export function composeDraft(i: DraftInput): { subject: string; body: string; claims: Draft["claims"]; error?: string } {
  const sourced = i.evidence.filter((e) => !e.inferred && /^https?:\/\//.test(e.sourceUrl));
  const needsEvidence = i.framework === "prospecting" || i.framework === "wholesale_enquiry";
  if (needsEvidence && !sourced.length) return { subject: "", body: "", claims: [], error: "No sourced evidence: a personalised draft cannot be written." };
  const hello = i.contactName ? `Assalamu alaikum ${i.contactName},` : "Assalamu alaikum,";
  const hook = sourced[0] ? `I saw that ${sourced[0].fact.replace(/\.$/, "")}.` : "";
  const sales = i.framework === "supplier_enquiry" || i.framework === "sample_request" ? false : true;
  let core: string; let subject: string;
  switch (i.framework) {
    case "supplier_enquiry": subject = `Wholesale enquiry: ${i.product ?? "product"}`; core = `We are a UK brand, Yaqeen Collective, sourcing ${i.product ?? "a product"}. Could you share your catalogue, minimum order quantity, unit price at ${i.qty ?? "small"} units, lead time and payment terms? We would start with a sample.`; break;
    case "sample_request": subject = `Sample request: ${i.product ?? "product"}`; core = `Could we order one sample of ${i.product ?? "the product"} before any larger order? Please confirm the sample price, delivery time and specification.`; break;
    case "follow_up": subject = `Following up: ${i.orgName}`; core = `A short follow-up on my earlier note. ${i.ask}`; break;
    case "wholesale_enquiry": subject = `Premium gifting for ${i.orgName}`; core = `We make premium Islamic gifts and clothing in the UK and can prepare a private quote for ${i.orgName}. ${i.ask}`; break;
    default: subject = `Premium Islamic gifting for ${i.orgName}`; core = `Yaqeen Collective makes premium Islamic clothing and gifts. ${i.ask}`;
  }
  const body = [hello, "", [hook, core].filter(Boolean).join(" "), "", `Kind regards,\n${i.senderName}\nYaqeen Collective`, ...(sales ? ["", i.optOutLine] : [])].join("\n");
  return { subject: subject.slice(0, 90), body, claims: sourced.slice(0, 1).map((e) => ({ text: e.fact, sourceUrl: e.sourceUrl })) };
}

// ── reply detection (1C.2/1C.6): deterministic on text and headers; ambiguous goes to the founder ──
export type Inbound = { from: string; subject: string; body: string; headers?: Record<string, string> };
export function classifyInbound(m: Inbound): Event | "ambiguous" {
  const t = `${m.subject}\n${m.body}`.toLowerCase(); const h = Object.fromEntries(Object.entries(m.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]));
  if (/mailer-daemon|postmaster/.test(m.from.toLowerCase()) || h["content-type"]?.includes("delivery-status") || /undeliverable|delivery (status )?notification|address not found|550 5\.1\.1/.test(t)) return "bounce";
  if (/\b(unsubscribe|remove me|stop (emailing|contacting)|opt[- ]?out|do not contact)\b/.test(t) || /^\s*stop\s*$/m.test(t)) return "opt_out";
  if (/\b(spam|report(ed)? you|gdpr complaint|ico)\b/.test(t)) return "complaint";
  if (h["auto-submitted"] && h["auto-submitted"] !== "no") return "ambiguous"; // out-of-office: not a reply, not a decline
  if (/\b(not interested|no thanks|no thank you|not for us|decline|not at this time)\b/.test(t)) return "decline";
  if (/\b(call|meeting|meet|zoom|teams|free (on|at)|available (on|at)|book)\b/.test(t) && /\b(yes|sure|happy|great|works|love to|keen)\b/.test(t)) return "meeting_booked";
  return t.trim().length > 0 ? "reply" : "ambiguous";
}

// ── supplier quote comparison, landed cost, profitability (1C.9, 1C.10) ──
export type Quote = { supplier: string; currency: string; unitMinor: number; moq: number; shippingMinor: number; dutyBps: number; otherMinor: number; fxToGbp: number; leadDays: number | null; sampleApproved: boolean; source: string };
export function landedUnitPence(q: Quote, qty: number): { ok: true; pence: number; breakdown: { goods: number; shipping: number; duty: number; other: number } } | { ok: false; error: string } {
  if (qty < q.moq) return { ok: false, error: `Quantity ${qty} is below the MOQ of ${q.moq}.` };
  if (!(q.fxToGbp > 0) || !(q.unitMinor > 0) || !q.source) return { ok: false, error: "Quote is missing a price, rate or source." };
  const goods = (q.unitMinor * qty * q.fxToGbp); const shipping = q.shippingMinor * q.fxToGbp; const duty = (goods + shipping) * q.dutyBps / 10_000; const other = q.otherMinor * q.fxToGbp;
  const per = (n: number) => Math.round(n / qty);
  return { ok: true, pence: Math.round((goods + shipping + duty + other) / qty), breakdown: { goods: per(goods), shipping: per(shipping), duty: per(duty), other: per(other) } };
}
export function compareQuotes(quotes: Quote[], qty: number) {
  const rows = quotes.map((q) => ({ q, r: landedUnitPence(q, qty) }));
  const ranked = rows.filter((x) => x.r.ok).map((x) => ({ supplier: x.q.supplier, landedPence: (x.r as { pence: number }).pence, leadDays: x.q.leadDays, sampleApproved: x.q.sampleApproved, source: x.q.source }))
    .sort((a, b) => a.landedPence - b.landedPence);
  return { ranked, excluded: rows.filter((x) => !x.r.ok).map((x) => ({ supplier: x.q.supplier, reason: (x.r as { error: string }).error })) };
}
export type PurchaseCheck = { qty: number; landedPence: number; sellPence: number; marginFloorPct: number; paymentFeeBps?: number; fulfilmentPence?: number; sampleApproved: boolean };
export function recommendPurchase(p: PurchaseCheck): { recommend: boolean; marginPct: number; profitPence: number; blockers: string[] } {
  const fee = Math.round(p.sellPence * (p.paymentFeeBps ?? 0) / 10_000); const profit = p.sellPence - fee - (p.fulfilmentPence ?? 0) - p.landedPence;
  const marginPct = p.sellPence > 0 ? Math.round((profit / p.sellPence) * 1000) / 10 : 0; const blockers: string[] = [];
  if (!p.sampleApproved) blockers.push("Sample not approved: sample first, never a bulk first order.");
  if (marginPct < p.marginFloorPct) blockers.push(`Margin ${marginPct}% is below the floor of ${p.marginFloorPct}%.`);
  if (p.sellPence <= 0) blockers.push("No approved selling price.");
  return { recommend: blockers.length === 0, marginPct, profitPence: profit * p.qty, blockers }; // a document only: placing an order is a founder action
}

// ── pipeline and performance (1C.11, 1C.13) ──
export const STAGES = ["prospect", "contacted", "replied", "meeting", "quoted", "won", "lost"] as const;
export type Opp = { stage: (typeof STAGES)[number]; valuePence: number | null; actualRevenuePence: number | null };
export function pipeline(opps: Opp[]) {
  const by = Object.fromEntries(STAGES.map((s) => [s, { count: 0, valuePence: 0 }])) as Record<(typeof STAGES)[number], { count: number; valuePence: number }>;
  for (const o of opps) { by[o.stage].count++; by[o.stage].valuePence += o.valuePence ?? 0; }
  const reached = (i: number) => opps.filter((o) => STAGES.indexOf(o.stage) >= i && o.stage !== "lost").length;
  const rate = (a: number, b: number) => (b === 0 ? null : Math.round((a / b) * 1000) / 10);
  return { by, replyRatePct: rate(reached(2), reached(1)), meetingRatePct: rate(reached(3), reached(2)), winRatePct: rate(by.won.count, by.won.count + by.lost.count), wonRevenuePence: opps.filter((o) => o.stage === "won").reduce((s, o) => s + (o.actualRevenuePence ?? 0), 0) };
}
export function costPer(spendPence: number, count: number): number | null { return count > 0 ? Math.round(spendPence / count) : null; }
export function laneOf(l: Lane): string { return l === "sales" ? "Sales" : "Procurement"; }
