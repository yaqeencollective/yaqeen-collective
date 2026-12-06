/**
 * Stripe Checkout appearance, sent with every session so it matches the site whatever the Dashboard says.
 *
 * Black page, white pill button, Inter: the site's "Monochrome editorial" system (DESIGN.md). Gold is a whisper on the site and Checkout has no
 * quiet slot for it (the only accent it exposes is the button), so it is deliberately not used here. The genuine mark is the logo.
 *
 * The business name is shown as text because a cardholder must recognise who they are paying; it is the trading name, not a new wordmark.
 *
 * Logo: Stripe fetches the image itself, so it must be a public https URL (it does NOT validate it when the session is created, so a bad URL just
 * shows no logo). Set STRIPE_CHECKOUT_LOGO_URL to `https://<site>/brand/checkout-mark.png` once the domain is live, or to a public Supabase Storage
 * URL before then. Unset means no logo is sent and the Dashboard's logo (if any) applies.
 */
export const CHECKOUT_BRAND = { name: "Yaqeen Collective", background: "#000000", button: "#ffffff" } as const;

export type CheckoutBranding = {
  display_name: string; background_color: string; button_color: string; border_style: "pill"; font_family: "inter";
  logo?: { type: "url"; url: string };
};

/** A usable public https URL, or null. Rejects http, credentials, localhost and private hosts so a misconfiguration cannot leak anything. */
export function publicHttpsUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.username || u.password) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^\d+\.\d+\.\d+\.\d+$/.test(h) || !h.includes(".")) return null;
    return u.toString();
  } catch { return null; }
}

export function checkoutBranding(env: Record<string, string | undefined> = process.env): CheckoutBranding {
  const logo = publicHttpsUrl(env.STRIPE_CHECKOUT_LOGO_URL);
  return {
    display_name: CHECKOUT_BRAND.name,
    background_color: CHECKOUT_BRAND.background,
    button_color: CHECKOUT_BRAND.button,
    border_style: "pill",
    font_family: "inter",
    ...(logo && { logo: { type: "url" as const, url: logo } }),
  };
}
