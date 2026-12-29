import "server-only";
import { getStripeServer } from "./stripe";
import { friendCodeFromSession, isReferralCode, newReferralCode, parseReferralConfig, referralsLive, type ReferralConfig } from "./customer-referral";
import type { StripeDb } from "./stripe-events";

/** The programme settings (`config.referrals`). Absent means off. */
export async function loadReferralConfig(): Promise<ReferralConfig> {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return parseReferralConfig({});
  try {
    const { createServerClient } = await import("./supabase/server");
    const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.referrals").maybeSingle();
    return parseReferralConfig(data?.value ?? {});
  } catch { return parseReferralConfig({}); }
}

/**
 * A customer's personal referral code. It is also a real Stripe promotion code, so STRIPE enforces the rules at checkout (first purchase only,
 * minimum order, redemption cap, GBP): the site never trusts the browser. Returns null unless the programme is switched on AND approved.
 */
export async function ensureReferralCode(db: StripeDb, email: string, cfg: ReferralConfig): Promise<string | null> {
  if (!referralsLive(cfg) || cfg.friendOffPence <= 0) return null;
  const owner = email.trim().toLowerCase(); if (!owner.includes("@")) return null;
  const { data: existing } = await db.from("referral_codes").select("code").eq("owner_email", owner).maybeSingle();
  if (existing?.code && isReferralCode(existing.code)) return existing.code as string;
  const stripe = await getStripeServer(); if (!stripe) return null;
  const couponId = `yaqeen-ref-${cfg.friendOffPence}`;
  try { await stripe.coupons.retrieve(couponId); } catch { await stripe.coupons.create({ id: couponId, amount_off: cfg.friendOffPence, currency: "gbp", duration: "once", name: "Friend referral" }); }
  for (let i = 0; i < 3; i++) {
    const code = newReferralCode();
    try {
      await stripe.promotionCodes.create({
        promotion: { type: "coupon", coupon: couponId }, code, max_redemptions: cfg.maxRewardsPerReferrer,
        restrictions: { first_time_transaction: true, minimum_amount: cfg.minOrderPence, minimum_amount_currency: "gbp" },
      });
      const { error } = await db.from("referral_codes").insert({ code, owner_email: owner });
      if (error) return null;
      return code;
    } catch { /* collision: try another */ }
  }
  return null;
}

/** Webhook step: when a paid order used a friend code, record a PENDING reward for a human to approve later. Best-effort; never fails the webhook. */
export async function recordReferralUse(db: StripeDb, sessionId: string, email: string | null | undefined, orderId?: string): Promise<void> {
  try {
    const cfg = await loadReferralConfig(); if (!referralsLive(cfg) || !email) return;
    const stripe = await getStripeServer(); if (!stripe) return;
    const s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["discounts.promotion_code"] });
    const code = friendCodeFromSession(s as never); if (!code) return;
    await db.from("referral_rewards").insert({ code, friend_email: email.trim().toLowerCase(), order_id: orderId ?? null, friend_discount_pence: cfg.friendOffPence, referrer_credit_pence: cfg.referrerCreditPence, status: "pending" });
  } catch { /* a duplicate friend is rejected by the unique index; anything else must not fail the webhook */ }
}
