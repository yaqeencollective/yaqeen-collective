/**
 * Turns Stripe events into stock and order changes. Pure of Stripe and Next: takes a plain event and an injected database + mailer.
 *
 * Guarantees (all exercised in tests/pg/webhook.test.ts against a real PostgreSQL server):
 *  - the same event id is processed once (claim_webhook_event); Stripe's retries of an unfinished or failed event are processed again;
 *  - the same PAYMENT can never create two orders or take stock twice, even if two different events carry it (commit_checkout is
 *    idempotent on the Stripe session id and serialised on the hold row);
 *  - a paid order whose stock was sold elsewhere is still recorded, flagged `needs_review`, and the owner is alerted: money has been
 *    taken, so the order must exist so a person can refund or fulfil it;
 *  - emails are keyed per order, so retries cannot send a second confirmation, and an email failure never fails the webhook.
 */
import { createHash } from "node:crypto";
import { logEvent } from "./log";
import { creditable, parseRefCode } from "./referral";
import { attributionFromMetadata } from "./attribution";
import { adminAlert, orderConfirmation, type OrderMailData } from "./email-templates";

type Res = { data: unknown; error: unknown };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type StripeDb = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<Res>; from: (t: string) => any };
export type Mailer = (template: string, to: string, mail: { subject: string; text: string; html: string }, dedupeKey: string) => Promise<unknown>;

export type StripeEventLike = { id: string; type: string; data: { object: Record<string, unknown> } };
export type HandleResult = { handled: boolean; action?: "committed" | "released" | "refunded" | "duplicate" | "ignored"; oversold?: boolean; orderNumber?: number; error?: string };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
const str = (v: unknown) => (typeof v === "string" && v ? v : "");

type Session = {
  id?: string; metadata?: Record<string, string>; payment_status?: string; amount_total?: number; currency?: string; payment_intent?: string | { id?: string } | null;
  customer_details?: { email?: string; name?: string; phone?: string; address?: Record<string, string> };
  shipping_details?: { name?: string; address?: Record<string, string> };
  collected_information?: { shipping_details?: { name?: string; address?: Record<string, string> } };
  total_details?: { amount_shipping?: number; amount_discount?: number };
};

/** What commit_checkout needs, taken from the Stripe session. Works for both the older `shipping_details` and the newer `collected_information` shape. */
export function sessionDetails(s: Session) {
  const ship = s.collected_information?.shipping_details ?? s.shipping_details;
  const addr = ship?.address ?? s.customer_details?.address ?? null;
  return {
    email: s.customer_details?.email ?? "", name: ship?.name ?? s.customer_details?.name ?? "", phone: s.customer_details?.phone ?? "",
    total_pence: num(s.amount_total), shipping_pence: num(s.total_details?.amount_shipping), discount_pence: num(s.total_details?.amount_discount),
    currency: (s.currency ?? "gbp").toUpperCase(), payment_intent: typeof s.payment_intent === "string" ? s.payment_intent : str(s.payment_intent?.id),
    shipping_country: addr?.country ?? "", shipping_address: addr ? { name: ship?.name ?? s.customer_details?.name ?? "", ...addr } : null,
  };
}

type Cart = { lines?: { name?: string; description?: string; quantity: number; unitPence: number }[]; bundles?: { boxId: string; copies: number; message?: string; unitPence: number; components?: { title: string; variantTitle?: string; quantity: number }[] }[] };

/** The order summary for the confirmation email, built from the stored cart (the same data the order was written from). */
export function orderMailData(o: { order_number: number; customer_name?: string | null; items: Cart; total_pence: number; shipping_pence: number; discount_pence: number; shipping_address?: OrderMailData["address"] }, boxTitle: (id: string) => string = (id) => id): OrderMailData {
  const lines: OrderMailData["lines"] = [
    ...(o.items.lines ?? []).filter((l) => l.unitPence >= 0).map((l) => ({ title: l.name ?? "Item", detail: l.description || undefined, quantity: l.quantity, unitPence: l.unitPence })),
  ];
  // Box lines already appear in `lines` (Stripe charges them as one line each); show their contents under the box instead of repeating them.
  for (const b of o.items.bundles ?? []) {
    const existing = lines.find((l) => l.title.startsWith("Gift box") && l.quantity === b.copies && l.unitPence === b.unitPence && !l.contents);
    const contents = (b.components ?? []).map((c) => `${c.quantity} x ${c.title}${c.variantTitle && c.variantTitle !== "Default" ? ` (${c.variantTitle})` : ""}`);
    if (existing) { existing.contents = contents; existing.message = b.message || undefined; existing.detail = undefined; }
    else lines.push({ title: `Gift box: ${boxTitle(b.boxId)}`, quantity: b.copies, unitPence: b.unitPence, contents, message: b.message || undefined });
  }
  const subtotal = lines.reduce((s, l) => s + (l.unitPence ?? 0) * l.quantity, 0);
  const pre = (o.items as unknown as { preorder?: { note?: string } }).preorder;
  return { ...(pre && { preorderNote: pre.note || "Pre-order" }), orderNumber: o.order_number, name: o.customer_name, lines, subtotalPence: subtotal, shippingPence: o.shipping_pence, discountPence: o.discount_pence, totalPence: o.total_pence, address: o.shipping_address };
}

export type Deps = { db: StripeDb; mail?: Mailer; adminEmail?: string; siteUrl?: string };

export async function handleStripeEvent(event: StripeEventLike, deps: Deps): Promise<HandleResult> {
  const { db } = deps;
  const o = event.data.object as Record<string, unknown>;

  const isPaid = event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded";
  const isLapsed = event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed";
  const isRefund = event.type === "charge.refunded";
  if (!isPaid && !isLapsed && !isRefund) return { handled: false, action: "ignored" };

  const s = o as Session;
  const ref = isRefund ? undefined : s.metadata?.hold_ref;
  // Sessions this site's stock-aware checkout did not start (e.g. a Payment Link) are not ours to commit.
  if (!isRefund && (!ref || !s.id)) return { handled: false, action: "ignored" };

  const claim = await db.rpc("claim_webhook_event", { p_provider: "stripe", p_event_id: event.id, p_type: event.type, p_payload: { session: s.id ?? null, hold: ref ?? null } });
  if (claim.error) { logEvent("error", "webhook.claim_failed", { event: event.id, type: event.type }); return { handled: false, error: "claim failed" }; }
  if (claim.data === "duplicate") { logEvent("info", "webhook.duplicate", { event: event.id, type: event.type }); return { handled: true, action: "duplicate" }; }
  const finish = (ok: boolean, error?: string) => db.rpc("finish_webhook_event", { p_provider: "stripe", p_event_id: event.id, p_ok: ok, p_error: error ?? null });

  try {
    if (isPaid) {
      if (s.payment_status && s.payment_status !== "paid") { await finish(true); return { handled: false, action: "ignored" }; }
      const { data, error } = await db.rpc("commit_checkout", { p_ref: ref, p_stripe_session: s.id, p_details: sessionDetails(s) });
      if (error) throw new Error("commit_checkout failed");
      const r = data as { ok?: boolean; error?: string; order_id?: string; order_number?: number; created?: boolean; reasons?: string[] } | null;
      if (!r || r.error) throw new Error(`commit_checkout: ${r?.error ?? "no result"}`);
      const flagged = r.ok === false;
      if (flagged) logEvent("warn", "order.needs_review", { order: r.order_number, reasons: (r.reasons ?? []).join(",") });
      await creditCreator(deps, s, r.order_id);
      await referralUse(deps, s, r.order_id);
      await markEarlyAccess(deps, s, r.order_id);
      await markRegistrantDiscount(deps, s, r.order_id);
      await notify(deps, r, flagged);
      await finish(true);
      logEvent("info", "order.committed", { order: r.order_number, created: r.created === true, flagged });
      return { handled: true, action: "committed", oversold: (r.reasons ?? []).includes("oversold"), orderNumber: r.order_number };
    }
    if (isLapsed) {
      const { error } = await db.rpc("release_reservation", { p_ref: ref });
      if (error) throw new Error("release failed");
      await db.rpc("preorder_release", { p_ref: ref });   // frees pre-order capacity for an expired or failed checkout (no-op otherwise)
      await db.from("checkout_holds").update({ status: "released" }).eq("ref", ref).eq("status", "held");
      await releaseRegistrantDiscount(deps, s);
      await finish(true);
      logEvent("info", "hold.released", { event: event.type });
      return { handled: true, action: "released" };
    }
    // charge.refunded: `amount_refunded` is cumulative, so a repeated event is harmless.
    const pi = str(o.payment_intent);
    if (pi) await db.rpc("record_refund", { p_payment_intent: pi, p_refunded_pence: num(o.amount_refunded) });
    // A FULL refund of a paid pre-order cancels it: the garment is no longer owed, so its capacity returns (idempotent; partial refunds keep it).
    if (pi && num(o.amount) > 0 && num(o.amount_refunded) >= num(o.amount)) {
      try {
        const { data: ord } = await db.from("orders").select("stripe_session_id").eq("stripe_payment_intent", pi).maybeSingle();
        const sid = ord?.stripe_session_id as string | undefined;
        if (sid) {
          const { data: hold } = await db.from("checkout_holds").select("ref").eq("stripe_session_id", sid).maybeSingle();
          if (hold?.ref) { await db.rpc("preorder_release", { p_ref: hold.ref }); logEvent("info", "preorder.capacity_released", { reason: "full_refund" }); }
        }
      } catch { /* the refund itself is recorded; capacity can be released by hand from Winter Drop admin */ }
    }
    await finish(true);
    return { handled: true, action: "refunded" };
  } catch (e) {
    const msg = (e as Error).message;
    logEvent("error", "webhook.failed", { event: event.id, type: event.type, error: msg });
    try { await finish(false, msg); } catch { /* the event stays 'received', so Stripe's retry is processed */ }
    return { handled: false, error: msg };   // 500 → Stripe retries; every step above is safe to repeat
  }
}

/** Customer confirmation + owner alert. Best-effort and keyed per order: a failure here never fails the webhook (the order is already safe). */
async function notify(deps: Deps, r: { order_id?: string; order_number?: number; reasons?: string[] }, flagged: boolean) {
  if (!deps.mail || !r.order_id) return;
  try {
    const { data } = await deps.db.from("orders").select("order_number,email,customer_name,items,total_pence,shipping_pence,discount_pence,shipping_address").eq("id", r.order_id).single();
    if (!data) return;
    if (data.email) {
      const mail = orderConfirmation(orderMailData(data));
      await deps.mail("order_confirmation", data.email, mail, `order_confirmation:${r.order_id}`);
    }
    if (flagged && deps.adminEmail) {
      const a = adminAlert({
        subject: `Order #${r.order_number} needs your attention`,
        lines: [`Reason: ${(r.reasons ?? []).join(", ")}.`, "The customer has paid. Check stock and the Stripe payment, then refund or fulfil the order."],
        link: deps.siteUrl ? `${deps.siteUrl}/admin/orders` : undefined,
      });
      await deps.mail("admin_alert", deps.adminEmail, a, `admin_alert:${r.order_id}`);
    }
  } catch (e) {
    logEvent("error", "email.failed", { order: r.order_number, error: (e as Error).message });
  }
}

/**
 * Records where a paid order came from (one row per order, unique on the order so a retried webhook cannot add a second) and credits a
 * creator when the checkout carried a referral code naming an agreed or active creator. Best-effort: a missing table, an unknown code or any
 * failure here never fails the webhook, because the order is already safe. Without analytics consent the checkout carries no tags, so no
 * row is written and the order reports as unattributed.
 */
async function creditCreator(deps: Deps, s: Session, orderId?: string) {
  if (!orderId) return;
  const code = parseRefCode(s.metadata?.creator_code);
  const tags = attributionFromMetadata(s.metadata);
  if (!code && !tags) return;
  try {
    let creatorCode: string | null = null;
    if (code) {
      const { data: creator } = await deps.db.from("creators").select("code,status").eq("code", code).maybeSingle();
      if (creator && creditable(creator)) creatorCode = creator.code;
    }
    if (!creatorCode && !tags) return;
    const { data: already } = await deps.db.from("attribution_touches").select("id").eq("order_id", orderId).limit(1);
    if (already && already.length) return;
    const hash = createHash("sha256").update(String(s.id)).digest("hex");
    await deps.db.from("attribution_touches").insert({
      session_hash: hash, order_id: orderId, landing_path: null,
      source: creatorCode ? "creator" : tags?.source ?? null, medium: creatorCode ? "referral" : tags?.medium ?? null, creator_code: creatorCode,
      campaign: tags?.campaign ?? null, utm_content: tags?.content ?? null, utm_term: tags?.term ?? null,
    });
    logEvent("info", creatorCode ? "creator.credited" : "order.attributed", creatorCode ? { code: creatorCode } : { source: tags?.source ?? "" });
  } catch (e) {
    logEvent("warn", "attribution.failed", { error: (e as Error).message });
  }
}

/** A paid order that came from an early-access link marks that waitlist entry as converted (single use). Best-effort: never fails the webhook. */
async function markEarlyAccess(deps: Deps, s: Session, orderId?: string) {
  const entry = typeof s.metadata?.ea_entry === "string" ? s.metadata.ea_entry : null;
  if (!entry || !orderId || !/^[0-9a-f-]{36}$/i.test(entry)) return;
  try {
    const now = new Date().toISOString();
    const { error } = await deps.db.from("waitlist_entries").update({ status: "converted", redeemed_at: now, redeemed_order_id: orderId, invite_token_hash: null }).eq("id", entry);
    if (error) throw error;
    await deps.db.from("waitlist_events").insert({ entry_id: entry, campaign: "winter-drop", kind: "redeemed", note: "paid order from the early access link", actor: "stripe" });
  } catch (e) { logEvent("warn", "early_access.mark_failed", { error: (e as Error).message }); }
}


/** A paid order that used a registrant's personal code marks the code as used (single use, once only). Best-effort: never fails the webhook. */
async function markRegistrantDiscount(deps: Deps, s: Session, orderId?: string) {
  const entry = typeof s.metadata?.disc_entry === "string" ? s.metadata.disc_entry : null;
  if (!entry || !orderId || !/^[0-9a-f-]{36}$/i.test(entry)) return;
  try {
    const { error } = await deps.db.from("waitlist_entries").update({ discount_redeemed_at: new Date().toISOString(), discount_order_id: orderId }).eq("id", entry).is("discount_redeemed_at", null);
    if (error) throw error;
    await deps.db.from("waitlist_events").insert({ entry_id: entry, campaign: "winter-drop", kind: "redeemed", note: `registration code used (${s.metadata?.disc_pence ?? "?"} pence off)`, actor: "stripe" });
  } catch (e) { logEvent("warn", "registrant_discount.mark_failed", { error: (e as Error).message }); }
}

/** An expired or failed checkout frees the code again (the 45 minute window would free it anyway). Best-effort. */
async function releaseRegistrantDiscount(deps: Deps, s: Session) {
  const entry = typeof s.metadata?.disc_entry === "string" ? s.metadata.disc_entry : null;
  if (!entry || !/^[0-9a-f-]{36}$/i.test(entry)) return;
  try { await deps.db.from("waitlist_entries").update({ discount_started_at: null }).eq("id", entry).is("discount_redeemed_at", null); } catch (e) { logEvent("warn", "registrant_discount.release_failed", { error: (e as Error).message }); }
}

/** Records a pending referral reward when the order used a friend code (best-effort, off unless the programme is live). */
async function referralUse(deps: Deps, s: Session, orderId?: string) {
  if (process.env.COMMERCE_PROVIDER !== "supabase") return;
  try { const { recordReferralUse } = await import("./referral-service"); await recordReferralUse(deps.db, String(s.id), (s as { customer_details?: { email?: string } }).customer_details?.email ?? (s as { customer_email?: string }).customer_email, orderId); } catch { /* never fail the webhook */ }
}
