/**
 * The Ramadan content and campaign calendar, built from configurable dates (pure, tested). Dates are expectations until the founder marks
 * them confirmed after the moon sighting. The calendar contains tasks and themes only: no copy, no urgency, no stock or price claims.
 */
import type { Pillar } from "./content";

export type RamadanTask = { due_on: string; phase: string; title: string; pillar: Pillar | null; note: string; needs: ("stock" | "supplier_lead_time" | "approved_offer" | "founder_review" | "sources")[] };

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function ramadanCalendar(start: string | null, eid: string | null, confirmed: boolean): { tasks: RamadanTask[]; caveat: string } {
  const caveat = confirmed ? "Dates confirmed by the founder." : "Dates are expected, not confirmed: the start and Eid follow the moon sighting and can move by a day. Plan around a one-day window.";
  if (!start) return { tasks: [], caveat: "Set the expected Ramadan start date to build the calendar." };
  const eidDay = eid ?? addDays(start, 29);
  const t = (offset: number, phase: string, title: string, pillar: Pillar | null, note: string, needs: RamadanTask["needs"] = []): RamadanTask => ({ due_on: addDays(start, offset), phase, title, pillar, note, needs });
  const tasks: RamadanTask[] = [
    t(-56, "Prepare", "Decide which products can honestly be on sale for Ramadan", "brand_story", "Only counted stock is sold; everything else goes on the waiting list. Confirm supplier lead times in writing before saying anything about delivery.", ["stock", "supplier_lead_time"]),
    t(-42, "Prepare", "Shoot the Ramadan footage and product macros", "product_education", "Real product only. List missing footage in the content item.", ["founder_review"]),
    t(-35, "Prepare", "Open the Ramadan waiting list posts", "gifting", "For products not yet available. Say plainly that they are not on sale yet.", ["stock"]),
    t(-28, "Prepare", "Creator gifting round (approved gifts only)", "customer_experiences", "Gifts are unconditional and disclosed. Needs approved budget and counted stock.", ["stock", "founder_review"]),
    t(-21, "Pre-Ramadan", "Practical essentials: preparing for Ramadan", "problem_solution", "Useful, specific, no scarcity.", []),
    t(-14, "Pre-Ramadan", "Quran-related reminder (sourced)", "reminders", "Every verse or hadith needs a named source you have checked. Arabic and translation shown separately.", ["sources", "founder_review"]),
    t(-7, "Pre-Ramadan", "Gifting guide for Ramadan", "gifting", "Only products that can be bought now or joined on the waiting list. No invented deadlines.", ["stock", "approved_offer"]),
    t(-2, "Pre-Ramadan", "Confirm the start date after the moon sighting", null, "Update the dates here once announced, then reschedule anything that moved.", ["founder_review"]),
    t(0, "Ramadan", "First day: a quiet welcome, no sales message", "islamic_lifestyle", "", []),
    t(7, "Ramadan", "Week one: product education from real footage", "product_education", "", []),
    t(14, "Ramadan", "Week two: customer or creator experience (authorised)", "customer_experiences", "Only content with recorded permission.", ["founder_review"]),
    t(20, "Last ten nights", "Last ten nights: reminders only; no promotion", "reminders", "Sourced and approved.", ["sources", "founder_review"]),
    t(21, "Eid gifting", "Eid gifting: what can be delivered, honestly", "gifting", "Use the real courier cut-off for the date. Never promise a date the courier has not confirmed.", ["stock", "approved_offer"]),
    { due_on: addDays(eidDay, -5), phase: "Eid gifting", title: "Order cut-off review for Eid", pillar: null, note: "Set from real courier times only.", needs: ["stock"] },
    { due_on: addDays(eidDay, 0), phase: "Eid", title: "Eid greeting and thank you", pillar: "brand_story", note: "Confirm the date after the sighting.", needs: ["founder_review"] },
    { due_on: addDays(eidDay, 7), phase: "After Eid", title: "Ask genuine customers for reviews and review the creator results", pillar: "customer_experiences", note: "Only customers who bought. Never offer anything in return for a positive review.", needs: [] },
  ];
  return { tasks: tasks.sort((a, b) => a.due_on.localeCompare(b.due_on)), caveat };
}
