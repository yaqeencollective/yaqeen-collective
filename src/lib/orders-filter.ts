/**
 * Commercial reporting must never count Stripe TEST-mode orders. Every Stripe Checkout Session id carries its mode in its prefix:
 * `cs_test_` in test mode, `cs_live_` in live mode. That prefix cannot be edited by anyone, unlike a note or a label, so it is the marker.
 * Manual orders have no session id (null) and are kept. Apply to every reporting query: revenue, VAT turnover, profit, attribution,
 * commission, "orders to ship" counts and the agents' order data. The admin order LIST deliberately still shows test orders (so they can
 * be found and understood); it labels them with `isTestOrder`.
 */
export const LIVE_ORDERS_FILTER = "stripe_session_id.is.null,stripe_session_id.not.like.cs_test_*";
export const isTestOrder = (o: { stripe_session_id?: string | null }): boolean => typeof o.stripe_session_id === "string" && o.stripe_session_id.startsWith("cs_test_");
