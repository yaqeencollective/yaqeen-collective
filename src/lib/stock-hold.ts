import "server-only";
import { randomUUID } from "node:crypto";
import type { CheckoutResult } from "./commerce/checkout";

type Ok = Extract<CheckoutResult, { ok: true }>;

/** Stripe Checkout sessions last at least 30 minutes; the stock hold outlives the session so a payment at the last second still has its stock. */
export const SESSION_MINUTES = 31;
export const HOLD_MINUTES = 45;

/**
 * Holds stock for a checkout in Postgres (reserve_stock): atomic, all-or-nothing, row-locked, 30 minutes.
 * The full re-priced cart (single lines and every gift box with its components and message) is stored with the hold so the
 * Stripe webhook can write the order from it. The database is the final authority on stock; the check in buildCheckoutLines is a courtesy.
 */
export async function holdStock(result: Ok, subtotalPence: number, expected: Record<string, unknown> = {}, ttlMinutes = HOLD_MINUTES): Promise<{ ok: true; ref: string } | { ok: false; error: string; status: number }> {
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const ref = `hold_${randomUUID()}`;
    const cart = {
      lines: result.lines.filter((l) => !l.bundle).map((l) => ({ variantId: l.variantId, quantity: l.quantity, name: l.name, description: l.description, unitPence: l.unitAmountPence })),
      bundles: result.bundles,
      ...expected,   // what shipping was offered (UK and international pence, allowed countries): the paid order is checked against it
    };
    const { error: holdErr } = await db.from("checkout_holds").insert({ ref, cart, total_pence: subtotalPence, expires_at: new Date(Date.now() + ttlMinutes * 60_000).toISOString() });
    if (holdErr) throw holdErr;
    const items = [...result.demand].map(([variant_id, quantity]) => ({ variant_id, quantity }));
    const { data, error } = await db.rpc("reserve_stock", { p_ref: ref, p_items: items, p_ttl_minutes: ttlMinutes });
    if (error) throw error;
    const r = data as { ok: boolean; shortfalls?: { reason: string }[] };
    if (!r?.ok) {
      await db.from("checkout_holds").update({ status: "released" }).eq("ref", ref);
      return { ok: false, status: 409, error: "Some items in your bag are no longer available in the quantity you chose. Please review your bag." };
    }
    return { ok: true, ref };
  } catch {
    return { ok: false, status: 502, error: "We couldn't start checkout. Please try again in a moment." };
  }
}

export async function releaseHold(ref: string) {
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    await db.rpc("release_reservation", { p_ref: ref });
    await db.from("checkout_holds").update({ status: "released" }).eq("ref", ref);
  } catch { /* the hold expires on its own */ }
}
