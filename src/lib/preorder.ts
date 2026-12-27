import type { Campaign } from "./campaign";

/**
 * Pre-order rules (pure). A paid pre-order is accepted only when EVERY condition holds; otherwise the answer says why, in words safe to show.
 * Nothing here takes money. Stripe LIVE keys are refused outright until the founder lifts that lock in code and settings.
 */
export type PreorderCheck = { ok: true; unitPence: number } | { ok: false; reason: "not_open" | "no_price" | "no_capacity_set" | "live_key_locked" | "bad_selection" | "limit" | "no_room"; message: string };
export const PREORDER_MESSAGES: Record<Exclude<PreorderCheck, { ok: true }>["reason"], string> = {
  not_open: "Pre-orders are not open yet.", no_price: "Pre-orders are not open yet.", no_capacity_set: "Pre-orders are not open yet.", live_key_locked: "Pre-orders are not open yet.",
  bad_selection: "Please choose a colour and size.", limit: "That is more than one order can include.", no_room: "Sorry, that colour and size is fully allocated. You can join the free waiting list instead.",
};
export const isStripeTestKey = (k: string | undefined) => typeof k === "string" && /^(sk|rk)_test_/.test(k);

export function checkPreorder(c: Campaign, sel: { colour: unknown; size: unknown; quantity: unknown }, env: { stripeKey?: string; capacityRow?: { capacity: number; allocated: number } | null }): PreorderCheck {
  const no = (reason: Exclude<PreorderCheck, { ok: true }>["reason"]): PreorderCheck => ({ ok: false, reason, message: PREORDER_MESSAGES[reason] });
  if (!(c.kind === "product" && c.state === "preorder_open" && c.redemptionEnabled)) return no("not_open");
  if (!c.preorderPence) return no("no_price");
  if (!isStripeTestKey(env.stripeKey)) return no("live_key_locked");          // test mode only until the founder approves live payments
  const colour = (c.colours ?? []).find((x) => x === sel.colour); const size = (c.sizes ?? []).find((x) => x === sel.size);
  if (!colour || !size || size === "Not sure") return no("bad_selection");     // "Not sure" is a demand answer, never a purchasable size
  const q = Number(sel.quantity); if (!Number.isInteger(q) || q < 1 || q > c.perCustomerLimit) return no("limit");
  if (!env.capacityRow) return no("no_capacity_set");
  if (env.capacityRow.allocated + q > env.capacityRow.capacity) return no("no_room");
  return { ok: true, unitPence: c.preorderPence };
}
/** Delivery wording, only from a founder-confirmed window. Never invented: with no confirmed window the pre-order cannot open. */
export function deliveryEstimate(c: Pick<Campaign, "datesConfirmed" | "countdownAt">): string | null {
  return c.datesConfirmed && c.countdownAt ? `Estimated delivery from ${new Date(c.countdownAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : null;
}
