/**
 * Payment methods offered at Stripe Checkout. The founder chose these for launch: debit and credit cards (Apple Pay and Google Pay are wallets
 * that ride on the "card" type), Stripe Link, and Revolut Pay. Everything else stays OFF on purpose.
 *
 * Why an allowlist in code and not only the Dashboard: the Dashboard can drift (someone ticks a method), and a method that settles late would
 * leave stock held with no order. `allowed_payment_method_types` makes Stripe offer ONLY these, whatever the Dashboard says. We then check the
 * list Stripe actually returned and refuse the session if anything else came back (fail closed).
 *
 * All three are confirmed at the moment the customer pays (payment_status "paid" on checkout.session.completed), so the stock hold (45 min) and
 * the order webhook work unchanged. Never add a delayed-notification method (Bacs Direct Debit, SEPA debit, bank transfer, vouchers) without
 * redesigning the hold: those settle in days. Klarna (4.99% + 35p, pay-later) and Amazon Pay are off by decision, not by limitation.
 */
export const CHECKOUT_PAYMENT_METHODS = ["card", "link", "revolut_pay"] as const;
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number];

/** Methods that confirm at payment time. Only these may ever be offered. */
export const INSTANT_CONFIRMATION: readonly string[] = ["card", "link", "revolut_pay"];

/** Known to settle days later or need the customer to pay offline. Listed so a test (and a reader) can see what is excluded and why. */
export const DELAYED_SETTLEMENT: readonly string[] = ["bacs_debit", "sepa_debit", "us_bank_account", "acss_debit", "customer_balance", "boleto", "oxxo", "konbini", "multibanco", "sofort"];

/** Off by owner decision: not delayed, but not wanted for launch. */
export const OFF_BY_DECISION: readonly string[] = ["klarna", "amazon_pay"];

/** Anything Stripe offered that is not on the allowlist. Empty means the session is safe to use. */
export const unexpectedMethods = (offered: readonly string[] | null | undefined): string[] => (offered ?? []).filter((m) => !(CHECKOUT_PAYMENT_METHODS as readonly string[]).includes(m));
