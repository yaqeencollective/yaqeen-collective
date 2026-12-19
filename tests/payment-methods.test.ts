import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { CHECKOUT_PAYMENT_METHODS, DELAYED_SETTLEMENT, INSTANT_CONFIRMATION, OFF_BY_DECISION, unexpectedMethods } from "@/lib/payment-methods";
import { checkoutBranding, publicHttpsUrl } from "@/lib/checkout-branding";

const route = readFileSync("src/app/api/checkout/route.ts", "utf8");

describe("payment methods: the founder's launch set only", () => {
  it("offers card (Apple Pay, Google Pay), Link and Revolut Pay and nothing else", () => {
    expect([...CHECKOUT_PAYMENT_METHODS]).toEqual(["card", "link", "revolut_pay"]);
  });
  it("never includes a delayed-settlement or owner-excluded method", () => {
    for (const m of [...DELAYED_SETTLEMENT, ...OFF_BY_DECISION, "bacs_debit", "sepa_debit", "klarna", "amazon_pay"]) expect(CHECKOUT_PAYMENT_METHODS as readonly string[]).not.toContain(m);
  });
  it("every offered method confirms at payment time, so the stock hold and webhook are safe", () => {
    for (const m of CHECKOUT_PAYMENT_METHODS) expect(INSTANT_CONFIRMATION).toContain(m);
  });
  it("flags anything Stripe offers that was not asked for", () => {
    expect(unexpectedMethods(["card", "link", "revolut_pay"])).toEqual([]);
    expect(unexpectedMethods(["card", "klarna", "bacs_debit"])).toEqual(["klarna", "bacs_debit"]);
    expect(unexpectedMethods(null)).toEqual([]);
  });
  it("the route uses the allowlist, no removed parameter, GBP and the stray-method guard", () => {
    expect(route).toContain("allowed_payment_method_types: [...CHECKOUT_PAYMENT_METHODS]");
    expect(route).not.toMatch(/payment_method_types:\s*\["card"\]/);
    expect(route).toContain("adaptive_pricing: { enabled: false }");
    expect(route).toContain("unexpectedMethods(session.payment_method_types)");
    expect(route).toContain("sessions.expire(");
  });
});

describe("checkout branding", () => {
  it("is black, white pill, Inter, with the trading name", () => {
    const b = checkoutBranding({});
    expect(b).toMatchObject({ display_name: "Yaqeen Collective", background_color: "#000000", button_color: "#ffffff", border_style: "pill", font_family: "inter" });
    expect(b.logo).toBeUndefined();
  });
  it("sends a logo only from a safe public https URL", () => {
    expect(checkoutBranding({ STRIPE_CHECKOUT_LOGO_URL: "https://yaqeencollective.com/brand/checkout-mark.png" }).logo).toEqual({ type: "url", url: "https://yaqeencollective.com/brand/checkout-mark.png" });
    for (const bad of ["http://yaqeencollective.com/x.png", "https://localhost/x.png", "https://127.0.0.1/x.png", "https://user:pw@yaqeencollective.com/x.png", "not a url", "https://intranet/x.png", ""]) {
      expect(publicHttpsUrl(bad), bad).toBeNull();
    }
  });
  it("uses no gold fill (gold is a whisper)", () => {
    const b = checkoutBranding({});
    expect(JSON.stringify(b).toLowerCase()).not.toContain("#c5ac80");
  });
});

describe("what the Stripe SDK really sends", () => {
  it("uses the current API version and form-encodes the allowlist and branding", async () => {
    let seen: { version?: string; body: string; path?: string } = { body: "" };
    const server = http.createServer((req, res) => {
      let body = ""; req.on("data", (c) => (body += c));
      req.on("end", () => {
        seen = { version: req.headers["stripe-version"] as string, body: decodeURIComponent(body), path: req.url };
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ id: "cs_test_x", object: "checkout.session", url: "https://checkout.stripe.com/x", payment_method_types: ["card", "link", "revolut_pay"] }));
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    try {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe("sk_test_local", { host: "127.0.0.1", port: (server.address() as AddressInfo).port, protocol: "http", maxNetworkRetries: 0 });
      const s = await stripe.checkout.sessions.create({
        mode: "payment", allowed_payment_method_types: [...CHECKOUT_PAYMENT_METHODS], adaptive_pricing: { enabled: false },
        branding_settings: checkoutBranding({ STRIPE_CHECKOUT_LOGO_URL: "https://yaqeencollective.com/brand/checkout-mark.png" }),
        line_items: [{ quantity: 1, price_data: { currency: "gbp", unit_amount: 2499, product_data: { name: "x" } } }],
      } as never, { idempotencyKey: "checkout-abc" });
      expect(s.id).toBe("cs_test_x");
      expect(seen.path).toBe("/v1/checkout/sessions");
      expect(seen.version).toMatch(/^2026-\d\d-\d\d\./);          // newer than 2026-09-30, where payment_method_types was removed
      expect(seen.body).toContain("allowed_payment_method_types[0]=card");
      expect(seen.body).toContain("allowed_payment_method_types[2]=revolut_pay");
      expect(seen.body).toContain("branding_settings[button_color]=#ffffff");
      expect(seen.body).toContain("branding_settings[logo][url]=https://yaqeencollective.com/brand/checkout-mark.png");
      expect(seen.body).toContain("adaptive_pricing[enabled]=false");
      expect(seen.body).not.toMatch(/(^|&)payment_method_types\[/);   // the removed parameter is not sent
    } finally { server.close(); }
  });
});
