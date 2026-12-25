import type { Summary } from "../insights";
import { buildCommercial, type CommercialInput } from "./commercial";

/**
 * The weekly founder digest. Pure: it turns counts the database already holds into a short, prioritised list of things to do, so the
 * founder reads one message instead of opening six screens. Rules only: no model, no cost. Nothing is invented: a figure that is not
 * measured is omitted or named as missing, and an empty week says so.
 */
export type DigestInput = {
  asOf: string;
  revenue: Pick<Summary, "last30Pence" | "prev30Pence" | "change30Pct" | "orders30" | "avgOrderPence" | "trailing12Pence"> | null;
  last7Pence: number;
  ordersToFulfil: number;
  ordersNeedReview: number;
  heldReviews: number;
  newMessages: number;
  newTradeEnquiries: number;
  uncountedProducts: number;
  planDue: { title: string; due_on: string; channel: string }[];
  planOverdue: { title: string; due_on: string; channel: string }[];
  creators: { prospects: number; agreed: number; active: number };
  subscribers: number;
  waitlist: number;
  vat: { percent: number; state: string; registered: boolean } | null;
  ai: { spentPence: number; capPence: number };
  checkoutLive: boolean;
  emailFailed: number;
  webhookFailed: number;
  /** Commercial pipeline, partners, suppliers, budget and deadlines (optional so older callers keep working). */
  commercial?: CommercialInput;
};

export type Digest = { title: string; summary: string; actions: string[]; facts: string[]; lines: string[]; top5: string[] };

const gbp = (p: number) => `£${(p / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function buildDigest(i: DigestInput): Digest {
  const actions: string[] = [];
  // Most urgent first: money and customers, then the launch path, then housekeeping.
  if (i.ordersNeedReview > 0) actions.push(`Review ${plural(i.ordersNeedReview, "order")} flagged for attention (oversold or a stock problem).`);
  if (i.ordersToFulfil > 0) actions.push(`Pack and post ${plural(i.ordersToFulfil, "paid order")}.`);
  if (i.newMessages > 0) actions.push(`Reply to ${plural(i.newMessages, "customer message")}.`);
  if (i.newTradeEnquiries > 0) actions.push(`Answer ${plural(i.newTradeEnquiries, "trade enquiry", "trade enquiries")}. These are potential stockists.`);
  if (i.webhookFailed > 0) actions.push(`${plural(i.webhookFailed, "payment event")} failed to process. Check the Overview screen before taking more orders.`);
  for (const t of i.planOverdue.slice(0, 5)) actions.push(`Overdue (${t.due_on}, ${t.channel}): ${t.title}.`);
  for (const t of i.planDue.slice(0, 5)) actions.push(`Due this week (${t.due_on}, ${t.channel}): ${t.title}.`);
  if (i.uncountedProducts > 0) actions.push(`Count stock for ${plural(i.uncountedProducts, "variant")}. Until counted they stay unavailable to buy.`);
  if (i.heldReviews > 0) actions.push(`${plural(i.heldReviews, "review")} held back for a decision (check the People screen).`);
  if (i.emailFailed > 0) actions.push(`${plural(i.emailFailed, "email")} failed to send. Check the email settings.`);
  if (i.vat && !i.vat.registered && i.vat.state !== "clear") actions.push(`VAT: sales are at ${i.vat.percent.toFixed(0)}% of the registration threshold. Read the VAT screen.`);
  if (i.creators.agreed + i.creators.active === 0 && i.creators.prospects === 0) actions.push("No creators are recorded yet. Shortlist a few on the Growth screen so the Ramadan outreach can start.");

  const facts: string[] = [];
  if (i.revenue && i.revenue.orders30 > 0) {
    const ch = i.revenue.change30Pct === null ? "" : `, ${i.revenue.change30Pct >= 0 ? "up" : "down"} ${Math.abs(i.revenue.change30Pct).toFixed(0)}% on the 30 days before`;
    facts.push(`Last 7 days: ${gbp(i.last7Pence)}. Last 30 days: ${gbp(i.revenue.last30Pence)} from ${plural(i.revenue.orders30, "order")}${ch}.`);
    if (i.revenue.avgOrderPence !== null) facts.push(`Average order: ${gbp(i.revenue.avgOrderPence)}.`);
  } else {
    facts.push(i.checkoutLive ? "No paid orders in the last 30 days." : "No sales yet: the shop is not taking payments, which is expected before launch.");
  }
  facts.push(`${plural(i.subscribers, "subscriber")} and ${plural(i.waitlist, "waiting-list sign-up")} with consent.`);
  facts.push(`Creators: ${i.creators.prospects} prospects, ${i.creators.agreed} agreed, ${i.creators.active} active.`);
  facts.push(i.ai.capPence > 0 ? `AI spend this month: ${gbp(i.ai.spentPence)} of ${gbp(i.ai.capPence)}.` : "AI spend this month: £0.00 (this report is produced by rules, not a paid model).");

  const summary = actions.length === 0 ? "Nothing needs you this week." : `${plural(actions.length, "thing")} for you this week.`;
  const title = `Weekly report, ${i.asOf}`;
  const com = i.commercial ? buildCommercial(i.commercial) : null;
  const lines = [summary, "", ...(com?.top5.length ? ["The five most valuable actions this week", ...com.top5, ""] : []), ...(actions.length ? ["To do", ...actions.map((a) => `- ${a}`), ""] : []), "Where things stand", ...facts.map((f) => `- ${f}`), ...(com ? ["", ...com.lines] : [])];
  return { title, summary, actions, facts, lines, top5: com?.top5 ?? [] };
}
