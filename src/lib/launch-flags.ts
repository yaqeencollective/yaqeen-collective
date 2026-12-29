/**
 * One switch for everything that has not launched.
 *
 * `data/site.json` → `launch.futureFeaturesPublic` is false until the founder approves a launch. While it is false the public site
 * shows only products that are live: no winter, gifting or Ramadan pages, no coming-soon product pages, no waiting-list forms.
 * Catalogue records are never deleted; this only controls what the public can see. The preview and admin are not affected.
 */
import site from "../../data/site.json";

type Launch = { futureFeaturesPublic?: boolean; privateProducts?: string[] };

export const futureFeaturesPublic = (): boolean => ((site as { launch?: Launch }).launch?.futureFeaturesPublic ?? false) === true;

/**
 * Temporary contingency, prepared and NOT active. `data/site.json` → `launch.mode`:
 *   "store"      the normal shop (default).
 *   "enquiries"  the shop pages redirect to /enquiries, a plain page that asks customers to email support, and /api/checkout refuses.
 * Switching it needs a deploy (it is read at build time for the redirects) and the founder's approval.
 */
export const enquiriesOnly = (): boolean => (site as { launch?: { mode?: string } }).launch?.mode === "enquiries";

/**
 * Products that exist and keep their stock but are NOT sold on the public storefront (`launch.privateProducts` in data/site.json).
 * Example: the portable prayer mats, held back for TikTok Shop, complimentary customer gifts and private prospecting gifts.
 * Unlike `futureFeaturesPublic`, this is not opened by the launch switch: the handle must be removed from the list by the founder.
 * Filtered in the public data layer (src/lib/commerce/index.ts), so pages, search, feeds, the sitemap, the bag and checkout all follow.
 * Admin (stock counting, orders) reads the database directly and is unaffected. Nothing is deleted. No gifting rule is created.
 */
export const privateProductHandles = (): string[] => (site as { launch?: Launch }).launch?.privateProducts ?? [];
/** Private either by the code-level list above, or by the dashboard: a product tagged "private" (no redeploy needed to change it). */
export const isPrivateProduct = (p: string | { handle: string; tags?: readonly string[] | null }): boolean => {
  const handle = typeof p === "string" ? p : p.handle;
  const tags = typeof p === "string" ? [] : p.tags ?? [];
  return privateProductHandles().includes(handle) || tags.includes("private");
};

/**
 * Customer data collection switch. OFF unless the environment variable COLLECT_CUSTOMER_DATA is exactly "on".
 * While it is off, every public route that stores personal data (contact, wholesale enquiry, newsletter, waiting list, interest,
 * gift claim) and checkout answer 503 with a message that points to the support email, so nothing is collected before the privacy
 * page and the ICO position are settled. Admin, agents and the founder's own tools are unaffected. It is an environment variable on
 * purpose: it can be switched in Vercel (then redeployed) without a code change, and Preview can have it on for testing while
 * Production stays off.
 */
export const collectingCustomerData = (): boolean => process.env.COLLECT_CUSTOMER_DATA === "on";

/**
 * The Winter Collection waiting list has its OWN switch, so it can open without opening anything else. `COLLECT_CUSTOMER_DATA` is the site-wide
 * switch that also opens checkout, the bag and every other form; it must stay off while only the free waiting list is wanted.
 */
export const collectingWinterWaitlist = (): boolean => process.env.COLLECT_WINTER_WAITLIST === "on" || collectingInterest();
/**
 * Demand capture (mailing list, restock and early-access requests) has its own switch, `COLLECT_INTEREST`, separate from `COLLECT_CUSTOMER_DATA`, which
 * also opens checkout, the bag and every order and enquiry form. Interest capture can therefore go live without opening commerce.
 */
export const collectingInterest = (): boolean => process.env.COLLECT_INTEREST === "on" || collectingCustomerData();

export const DATA_CLOSED_MESSAGE = `We are not taking messages, sign-ups or orders through the website just yet. Please email ${(site as { brand?: { supportEmail?: string } }).brand?.supportEmail ?? "support@yaqeencollective.com"} and we will reply.`;

/** Catalogue-only mode: the whole site is browsable but nothing can be ordered. It is simply "customer data collection is closed". */
export const catalogueOnly = (): boolean => !collectingCustomerData();
/** Checkout is only genuinely live when a Stripe key exists AND the founder has opened ordering. A test key in Production must never make the site claim payments work. */
/** A Stripe TEST key on the real (Production) site must never take or imply a payment: a customer could believe a test payment was a purchase. */
export const stripeTestKeyOnProduction = (): boolean => /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "") && process.env.VERCEL_ENV === "production";
/** The mirror guard: a LIVE Stripe key anywhere except the real site (previews, staging, local) must never create a Checkout session, so test traffic can never reach live payments. */
export const stripeLiveKeyOffProduction = (): boolean => /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "") && process.env.VERCEL_ENV !== "production" && process.env.NODE_ENV === "production";
export const checkoutIsLive = (): boolean => Boolean(process.env.STRIPE_SECRET_KEY) && !stripeTestKeyOnProduction() && !stripeLiveKeyOffProduction() && collectingCustomerData();
/** The one line shown beside the (absent) buy button while ordering is closed. Product pages only: there is no site-wide banner. No stock, date or delivery promise. */
export const ORDER_NOT_OPEN_NOTE = `Online ordering is not open yet. For wholesale, gifting and trade enquiries, email ${(site as { brand?: { supportEmail?: string } }).brand?.supportEmail ?? "support@yaqeencollective.com"}.`;
