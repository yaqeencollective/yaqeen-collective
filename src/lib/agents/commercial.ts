/**
 * Commercial section of the weekly executive report. Pure: counts in, a ranked "five most valuable actions" and short sections out.
 * Reuses the existing Weekly insights agent and digest (rules only, no model, no cost). Nothing is invented: a figure that is not
 * measured is named as missing.
 */
export type Allocation = { key: string; label: string; pence: number };
export type CalendarItem = { date: string; title: string; provisional?: boolean };
export type CommercialInput = {
  asOf: string;
  orgs: { total: number; byStatus: Record<string, number> };
  drafts: { pending: number; blocked: number };
  approvalsWaiting: number;
  partners: { identified: number };
  suppliers: { identified: number; quoted: number };
  budget: { totalPence: number; allocations: Allocation[]; committedPence: number };
  calendar: CalendarItem[];
  uncountedVariants: number;
  checkoutLive: boolean;
  /** Fields the report could not read (shown as unavailable, never as zero). */
  unavailable?: string[];
};
export type Commercial = { top5: string[]; lines: string[] };

const gbp = (p: number) => `£${(p / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const daysUntil = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function buildCommercial(i: CommercialInput): Commercial {
  const cand: { score: number; text: string }[] = [];
  const upcoming = i.calendar.map((c) => ({ ...c, days: daysUntil(i.asOf, c.date) })).filter((c) => c.days >= 0).sort((a, b) => a.days - b.days);
  const ramadan = upcoming.find((c) => /Ramadan begins/.test(c.title));
  const festival = upcoming.find((c) => /Shopping Festival/.test(c.title));
  if (festival && festival.days <= 45) cand.push({ score: 95, text: `Decide on a Shopping Festival stand (${festival.days} days away). The organiser publishes no stand price; a no-commitment enquiry draft is ready for your approval.` });
  if (i.approvalsWaiting > 0) cand.push({ score: 90 - Math.min(i.approvalsWaiting, 20) * 0 , text: `Clear ${i.approvalsWaiting} approval${i.approvalsWaiting === 1 ? "" : "s"} waiting (outreach, supplier and content drafts). Nothing is sent until you approve.` });
  if (i.drafts.blocked > 0) cand.push({ score: 85, text: `Say yes or no to ${i.drafts.blocked} outreach draft${i.drafts.blocked === 1 ? "" : "s"} held only because the recipient address is third-party published ("risky").` });
  if (i.suppliers.quoted === 0) cand.push({ score: 80, text: `Get the first written supplier quote: ${i.suppliers.identified} suppliers are recorded and none has quoted. Djellabas and the Kit samples set the Ramadan timetable.` });
  if (ramadan && i.uncountedVariants > 0) cand.push({ score: ramadan.days <= 60 ? 75 : 55, text: `Stock is uncounted for ${i.uncountedVariants} variants and Ramadan is about ${ramadan.days} days away. Counts decide what can be sold, quoted or restocked.` });
  if (!i.checkoutLive) cand.push({ score: 70, text: "Finish the live Stripe steps (live key, live webhook secret, one real order and refund). Checkout stays closed until then." });
  if (i.orgs.total < 20) cand.push({ score: 60, text: `Pipeline has ${i.orgs.total} organisations; the target is 20 qualified prospects. Research continues; approve the first sends to start replies.` });
  if (i.partners.identified < 15) cand.push({ score: 58, text: `Partner list has ${i.partners.identified} of the 15 target creators, scholars and podcast hosts; each needs evidence before any message.` });
  if (i.budget.committedPence === 0) cand.push({ score: 50, text: `No part of the ${gbp(i.budget.totalPence)} product budget is committed. Approve one sample order (djellaba or Kit) once a written quote exists.` });
  const top5 = cand.sort((a, b) => b.score - a.score).slice(0, 5).map((c, n) => `${n + 1}. ${c.text}`);

  const lines: string[] = [];
  const st = i.orgs.byStatus;
  lines.push("Commercial pipeline", `- ${i.orgs.total} organisations tracked (${Object.entries(st).map(([k, v]) => `${v} ${k}`).join(", ") || "none"}); ${i.drafts.pending} drafts waiting for approval, ${i.drafts.blocked} held on address approval; ${i.approvalsWaiting} approvals waiting in total.`);
  lines.push(`- Partners (scholars, teachers, creators, podcasts): ${i.partners.identified} identified. Suppliers: ${i.suppliers.identified} recorded, ${i.suppliers.quoted} with a written quote.`);
  lines.push("", "Budget (founder's product budget)");
  const remaining = i.budget.totalPence - i.budget.committedPence;
  lines.push(`- ${gbp(i.budget.totalPence)} total, ${gbp(i.budget.committedPence)} committed (expenses recorded as sourcing, samples or packaging), ${gbp(remaining)} remaining.`);
  lines.push(`- Allocations: ${i.budget.allocations.map((a) => `${a.label} ${gbp(a.pence)}`).join("; ")}. They are flexible against real quotes.`);
  lines.push("", "Deadlines");
  for (const c of upcoming.slice(0, 5)) lines.push(`- ${c.date} (${c.days} days)${c.provisional ? " [provisional]" : ""}: ${c.title}`);
  if (!upcoming.length) lines.push("- None recorded.");
  if (i.unavailable?.length) lines.push("", `Unavailable this week: ${i.unavailable.join(", ")}.`);
  return { top5, lines };
}
