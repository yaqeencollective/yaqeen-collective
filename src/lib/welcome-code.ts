import "server-only";
import { getStripeServer } from "./stripe";
import { makeCode } from "./incentive";

/** Codes can be issued only when both the database and Stripe are connected. */
export const issuanceReady = () =>
  process.env.COMMERCE_PROVIDER === "supabase" && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && Boolean(process.env.STRIPE_SECRET_KEY);

/**
 * Creates a unique, single-use, first-order-only Stripe promotion code (expires in 30 days).
 * The shared coupon (`yaqeen-welcome-<percent>`) is created on first use. Redemption is enforced by Stripe, not the browser.
 */
export async function issueWelcomeCode(percent: number): Promise<{ code: string; couponId: string; expiresAt: Date } | null> {
  const stripe = await getStripeServer();
  if (!stripe) return null;
  const couponId = `yaqeen-welcome-${percent}`;
  try {
    await stripe.coupons.retrieve(couponId);
  } catch {
    await stripe.coupons.create({ id: couponId, percent_off: percent, duration: "once", name: `Welcome ${percent}% off` });
  }
  const expiresAt = new Date(Date.now() + 30 * 86_400_000);
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = makeCode("YAQEEN");
    try {
      await stripe.promotionCodes.create({
        promotion: { type: "coupon", coupon: couponId },   // stripe SDK 18+ shape (the bare `coupon` parameter was replaced)
        code,
        max_redemptions: 1,
        expires_at: Math.floor(expiresAt.getTime() / 1000),
        restrictions: { first_time_transaction: true },
      });
      return { code, couponId, expiresAt };
    } catch {
      /* code collision → try another */
    }
  }
  return null;
}
