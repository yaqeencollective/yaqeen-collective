/** Turns Stripe events into stock and order changes. Pure of Stripe and Next: takes a plain event and a db with `rpc` and `from`. */
type Db = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>; from: (t: string) => { update: (r: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<unknown> } } };

export type StripeEventLike = { type: string; data: { object: Record<string, unknown> } };
export type HandleResult = { handled: boolean; action?: "committed" | "released" | "ignored"; oversold?: boolean; error?: string };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);

export async function handleStripeEvent(event: StripeEventLike, db: Db): Promise<HandleResult> {
  const s = event.data.object as { id?: string; metadata?: Record<string, string>; customer_details?: { email?: string }; amount_total?: number; total_details?: { amount_shipping?: number }; payment_status?: string };
  const ref = s.metadata?.hold_ref;
  // Sessions without a hold were not started by this site's stock-aware checkout: nothing to commit.
  if (!ref || !s.id) return { handled: false, action: "ignored" };

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    if (s.payment_status && s.payment_status !== "paid") return { handled: false, action: "ignored" };
    const { data, error } = await db.rpc("commit_checkout", {
      p_ref: ref, p_stripe_session: s.id, p_email: s.customer_details?.email ?? "", p_total_pence: num(s.amount_total), p_shipping_pence: num(s.total_details?.amount_shipping),
    });
    if (error) return { handled: false, error: "commit failed" };
    const r = data as { ok?: boolean; oversold?: unknown } | null;
    // `oversold` means a hold expired and the stock was sold elsewhere in the meantime: the order exists, a person must resolve it.
    return { handled: true, action: "committed", oversold: Boolean(r?.oversold && (!Array.isArray(r.oversold) || r.oversold.length)) };
  }
  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const { error } = await db.rpc("release_reservation", { p_ref: ref });
    if (error) return { handled: false, error: "release failed" };
    await db.from("checkout_holds").update({ status: "released" }).eq("ref", ref);
    return { handled: true, action: "released" };
  }
  return { handled: false, action: "ignored" };
}
