// Pure logic for the sales and procurement CRM (roadmap 1C.3, 1C.4, 1C.7 to 1C.11). No I/O, no model, no invented figures.
// Every number comes from a recorded quote or evidence row; anything missing is reported as missing, never guessed.
import type { Draft, Event, Lane } from "./gate";

/** The founder's own test fixtures are named "TEST: ...". They never count in pipeline figures, reply rates, due lists or any follow-up or campaign. */
export const isTestOrg = (name: unknown): boolean => typeof name === "string" && /^\s*test\s*:/i.test(name);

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
export const FRAMEWORKS = ["prospecting", "wholesale_enquiry", "masjid_partnership", "corporate_gifting", "nikah_gifting", "supplier_enquiry", "sample_request", "supplier_negotiation", "creator_partnership", "event_sponsorship", "customer_retention", "follow_up"] as const;
export type Framework = (typeof FRAMEWORKS)[number];
export const FRAMEWORK_LABEL: Record<Framework, string> = { prospecting: "B2B prospecting", wholesale_enquiry: "Wholesale enquiry", masjid_partnership: "Masjid and institution partnership", corporate_gifting: "Corporate gifting", nikah_gifting: "Nikah and wedding gifting", supplier_enquiry: "Supplier sourcing", sample_request: "Sample request", supplier_negotiation: "Supplier price negotiation", creator_partnership: "Creator and affiliate partnership", event_sponsorship: "Event sponsorship", customer_retention: "Customer retention", follow_up: "Follow-up" };
const SUPPLIER: Framework[] = ["supplier_enquiry", "sample_request", "supplier_negotiation"];
const NEEDS_EVIDENCE: Framework[] = ["prospecting", "wholesale_enquiry", "masjid_partnership", "corporate_gifting", "nikah_gifting", "creator_partnership", "event_sponsorship"];
export type DraftInput = { framework: Framework; contactName: string | null; orgName: string; senderName: string; ownDomain: string; optOutLine: string; evidence: Evidence[]; ask: string; product?: string; qty?: number; targetPriceNote?: string; lastOrderNote?: string };
const STRIP = (t: string) => t.replace(/[\u2013\u2014]/g, ",").replace(/\s+,/g, ",");
export function composeDraft(i: DraftInput): { subject: string; body: string; claims: Draft["claims"]; error?: string } {
  const sourced = i.evidence.filter((e) => !e.inferred && /^https?:\/\//.test(e.sourceUrl));
  if (NEEDS_EVIDENCE.includes(i.framework) && !sourced.length) return { subject: "", body: "", claims: [], error: "No sourced evidence: a personalised draft cannot be written." };
  if (i.framework === "customer_retention" && !i.lastOrderNote) return { subject: "", body: "", claims: [], error: "Retention emails need a real order on record." };
  if (i.framework === "supplier_negotiation" && !i.targetPriceNote) return { subject: "", body: "", claims: [], error: "A negotiation draft needs a recorded quote to refer to." };
  const supplier = SUPPLIER.includes(i.framework);
  const hello = i.contactName ? `Assalamu alaikum ${i.contactName},` : "Assalamu alaikum,";
  const hook = sourced[0] ? `I saw that ${sourced[0].fact.replace(/\.$/, "")}.` : "";
  const p = i.product ?? "the product";
  const T: Record<Framework, [string, string]> = {
    prospecting: [`Premium Islamic gifting for ${i.orgName}`, `Yaqeen Collective makes premium Islamic clothing and gifts in the UK. ${i.ask}`],
    wholesale_enquiry: [`Wholesale for ${i.orgName}`, `We can prepare a private quote for ${i.orgName}, based on your quantity and date. ${i.ask}`],
    masjid_partnership: [`Supporting ${i.orgName}`, `We would like to support your community, for example through product donated in kind for an event or fundraiser. ${i.ask}`],
    corporate_gifting: [`Gifting for your team and clients`, `Our gift sets are built for Eid, Ramadan and corporate occasions, and can be prepared in quantity. ${i.ask}`],
    nikah_gifting: [`Gifting for your nikah couples`, `Many couples want a meaningful gift for guests and family. We prepare premium sets in small and large quantities. ${i.ask}`],
    supplier_enquiry: [`Wholesale enquiry: ${p}`, `We are a UK brand, Yaqeen Collective, looking at ${p}. Could you share your trade catalogue and price list, minimum order quantities, price at ${i.qty ?? "a small number of"} units, sample availability and price, delivery costs to the UK, lead time and payment terms? We would start with a sample and nothing will be ordered before we have agreed terms in writing.`],
    sample_request: [`Sample request: ${p}`, `Could we order one sample of ${p} before any larger order? Please confirm the sample price, delivery time and specification.`],
    supplier_negotiation: [`Your quote for ${p}`, `Thank you for your quote (${i.targetPriceNote}). To work with you, we would need a smaller trial quantity or a lower minimum, and a clearer price at the next quantity step. ${i.ask}`],
    creator_partnership: [`A collaboration idea`, `We would like to send you a piece to try, with no obligation to post. ${i.ask}`],
    event_sponsorship: [`Sponsoring ${i.orgName}`, `We are interested in supporting your event with product in kind first. ${i.ask}`],
    customer_retention: [`Thank you from Yaqeen Collective`, `Thank you for your recent order (${i.lastOrderNote}). ${i.ask}`],
    follow_up: [`Following up: ${i.orgName}`, `A short follow up on my earlier note. ${i.ask}`],
  };
  const [subject, core] = T[i.framework];
  const body = STRIP([hello, "", [supplier || i.framework === "customer_retention" ? "" : hook, core].filter(Boolean).join(" "), "", `Kind regards,\n${i.senderName}${/yaqeen collective/i.test(i.senderName) ? "" : "\nYaqeen Collective"}`, ...(supplier ? [] : ["", i.optOutLine])].join("\n"));
  return { subject: STRIP(subject).slice(0, 90), body, claims: supplier ? [] : sourced.slice(0, 1).map((e) => ({ text: e.fact, sourceUrl: e.sourceUrl })) };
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
