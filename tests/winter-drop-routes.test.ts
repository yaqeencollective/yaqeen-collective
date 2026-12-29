import { beforeEach, describe, expect, it, vi } from "vitest";

// ── a recording stand-in for the Supabase client ────────────────────────────────────────────────────────────
const calls: { table: string; op: string; row?: unknown; opts?: unknown }[] = [];
let entry: Record<string, unknown> | null = null;       // what the token lookup returns
let claimed = true;                                     // whether the atomic claim wins
let stripeCreate = vi.fn(async (_p: Record<string, unknown>) => ({ url: "https://checkout.stripe.test/s", payment_method_types: ["card", "link", "revolut_pay"], id: "cs_test_1" }));
const holdCalls: unknown[][] = [];
function chain(table: string) {
  const c: Record<string, unknown> = {};
  const self = () => c;
  Object.assign(c, {
    upsert: (row: unknown, opts: unknown) => { calls.push({ table, op: "upsert", row, opts }); return c; },
    insert: async (row: unknown) => { calls.push({ table, op: "insert", row }); return { data: null, error: null }; },
    update: (row: unknown) => { calls.push({ table, op: "update", row }); return c; },
    select: () => c, eq: self, neq: self, is: self, or: self, not: self, gte: self, order: self, limit: self,
    maybeSingle: async () => ({ data: table === "waitlist_entries" ? entry : table === "subscribers" ? { id: "s1" } : null, error: null }),
    then: (res: (v: unknown) => void) => res({ data: table === "waitlist_entries" && calls.at(-1)?.op === "update" ? (claimed ? [{ id: "e1" }] : []) : [{ id: "new-id" }], error: null }),
  });
  return c;
}
vi.mock("@/lib/supabase/server", () => ({ createServerClient: () => ({ from: (t: string) => chain(t) }) }));
let legalOk = true;
vi.mock("@/lib/legal", async (orig) => ({ ...(await orig<typeof import("@/lib/legal")>()), legalApproved: () => legalOk }));
vi.mock("@/lib/db-ready", () => ({ dbReady: () => true }));
vi.mock("@/lib/rate-limit", () => ({ allowRequest: async () => allow }));
vi.mock("@/lib/content", () => ({ getConfig: async () => ({ newsletter: { consentText: "Email me about new Yaqeen products." } }) }));
const { deliver } = vi.hoisted(() => ({ deliver: vi.fn() })); vi.mock("@/lib/email", () => ({ deliver, waitlistConfirmation: vi.fn() }));
let allow = true;
// checkout dependencies
const product = { id: "p", handle: "heavyweight-moroccan-djellaba", title: "Djellaba", subtitle: "", images: [], tags: [], options: [], variants: [{ id: "v1", title: "Black / M", availableForSale: true, quantityAvailable: 5, price: { amount: "59.99", currencyCode: "GBP" }, selectedOptions: { Colour: "Black", Size: "M" } }] };
const other = { ...product, id: "o", handle: "kufi", variants: [{ ...product.variants[0], id: "v9", price: { amount: "14.99", currencyCode: "GBP" } }] };
vi.mock("@/lib/commerce", () => ({ getProducts: async () => [product, other] }));
vi.mock("@/lib/gifts/load", () => ({ loadGiftConfig: async () => ({ purchasingEnabled: false }) }));
vi.mock("@/lib/stripe", () => ({ getStripeServer: async () => ({ checkout: { sessions: { create: (p: Record<string, unknown>) => stripeCreate(p), expire: async () => undefined } } }) }));
vi.mock("@/lib/stock-hold", () => ({ SESSION_MINUTES: 30, holdStock: async (...a: unknown[]) => { holdCalls.push(a); return { ok: true as const, ref: "ref1" }; }, releaseHold: async () => undefined }));
vi.mock("@/lib/shipping-settings", () => ({ loadShippingConfigFresh: async () => ({ freeThresholdGBP: 50, ukStandardPriceGBP: 3.95, countries: ["GB"], internationalPriceGBP: null, deliveryDays: null, approved: false }), loadIntlConfigFresh: async () => ({ enabled: false }), loadWeightsByHandle: async () => new Map() }));
vi.mock("@/lib/availability", async (orig) => ({ ...(await orig<typeof import("../src/lib/availability")>()), variantAvailability: () => ({ canPurchase: true, state: "in_stock" }) }));
let redemptionOn = false; let settings: Record<string, unknown> = {};
vi.mock("@/lib/campaign-config", async () => { const real = await vi.importActual<typeof import("../src/lib/campaign")>("../src/lib/campaign"); return { loadCampaign: async (k: unknown) => { const c = real.getCampaign(k); return c ? real.applySettings(c, { ...(redemptionOn ? { state: "exclusive_preorder" as const, redemptionEnabled: true, earlyAccessPence: 4499 } : {}), ...settings }) : c; } }; });

import { POST as register } from "../src/app/api/winter-drop/route";
import { POST as unsubscribe } from "../src/app/api/winter-drop/unsubscribe/route";
import { POST as checkout } from "../src/app/api/checkout/route";
import { GET as adminGet, POST as adminPost, PUT as adminPut } from "../src/app/api/admin/winter-drop/route";
import { hashToken, newToken } from "../src/lib/campaign";

const req = (url: string, body: unknown) => new Request(url, { method: "POST", body: JSON.stringify(body) }) as never;
const good = { campaign: "winter-drop", firstName: "Aisha", email: "Aisha@Example.invalid", heightCm: 172, size: "M", colour: "Black", source: "instagram", consent: false };

beforeEach(() => { legalOk = true; calls.length = 0; holdCalls.length = 0; allow = true; entry = null; claimed = true; redemptionOn = false; settings = {}; deliver.mockClear(); stripeCreate = vi.fn(async () => ({ url: "https://checkout.stripe.test/s", payment_method_types: ["card", "link", "revolut_pay"], id: "cs_test_1" })); vi.unstubAllEnvs(); });

describe("POST /api/winter-drop (public registration)", () => {
  it("stores one registration, with consent unticked, and sends one service confirmation (with the personal code, no marketing)", async () => {
    const r = await register(req("http://x/api/winter-drop", good));
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ ok: true });
    const up = calls.find((c) => c.table === "waitlist_entries" && c.op === "upsert")!;
    expect(up.opts).toMatchObject({ onConflict: "email,dedupe_key", ignoreDuplicates: true });
    expect(up.row).toMatchObject({ campaign: "winter-drop", email: "aisha@example.invalid", first_name: "Aisha", height_cm: null, size: "M", colour: "Black", second_colour: null, consent: false, consent_at: null, consent_version: null, consent_text: null, privacy_version: "2026-12-28.1", dedupe_key: "campaign:winter-drop" });
    expect(Object.keys(up.row as object)).not.toContain("phone"); expect(Object.keys(up.row as object)).not.toContain("chest_cm");
    expect(calls.some((c) => c.table === "subscribers")).toBe(false);          // no subscription without the separate tick
    expect(calls.find((c) => c.table === "waitlist_events")).toBeTruthy();
    expect(deliver).toHaveBeenCalledTimes(1);
    const mail = deliver.mock.calls[0][2] as { text: string; to: string }; expect(mail.to).toBe("aisha@example.invalid"); expect(mail.text).toMatch(/WINTER-[A-Z0-9]{5}-[A-Z0-9]{5}/); expect(mail.text).not.toMatch(/early.access price|£54|£59|£64/i); expect(mail.text).toMatch(/https:\/\/[^\s]+\/winter-drop\/unsubscribe\/[A-Za-z0-9_-]{43}/); expect(mail.text).toMatch(/does not reserve stock or require any payment/);
  });
  it("records marketing consent only when ticked, with its history", async () => {
    await register(req("http://x/api/winter-drop", { ...good, consent: true, secondColour: "Navy" }));
    const row = calls.find((c) => c.table === "waitlist_entries" && c.op === "upsert")!.row as Record<string, unknown>;
    expect(row).toMatchObject({ consent: true, consent_version: "2026-12-28.1", consent_text: "Also send me general marketing emails about other new collections, offers and giveaways from Yaqeen. This is separate from Winter Collection updates, which you are already asking for above.", second_colour: "Navy" }); expect(row.consent_at).toBeTruthy();
    const events = calls.filter((c) => c.table === "waitlist_events").flatMap((c) => c.row as { kind: string }[]);
    expect(events.map((e) => e.kind)).toEqual(["registered", "consent_given"]);
    expect(calls.some((c) => c.table === "consent_events")).toBe(true);
  });
  it("refuses while customer data collection is closed, with the support address", async () => {
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "");
    const r = await register(req("http://x/api/winter-drop", good));
    expect(r.status).toBe(503); expect((await r.json()).error).toMatch(/support@yaqeencollective\.com/);
    expect(calls.length).toBe(0);
  });
  it("refuses to collect anything until the privacy notice is approved, even when the switch is on", async () => {
    legalOk = false;
    const r = await register(req("http://x/api/winter-drop", good));
    expect(r.status).toBe(503); expect(calls.length).toBe(0);
  });
  it("the waiting-list switch opens only the waiting list: checkout and the site-wide data switch stay closed", async () => {
    vi.stubEnv("COLLECT_CUSTOMER_DATA", ""); vi.stubEnv("COLLECT_WINTER_WAITLIST", "on"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    const { collectingCustomerData, checkoutIsLive, collectingWinterWaitlist } = await import("../src/lib/launch-flags");
    expect(collectingWinterWaitlist()).toBe(true); expect(collectingCustomerData()).toBe(false); expect(checkoutIsLive()).toBe(false);
    expect((await register(req("http://x/api/winter-drop", good))).status).toBe(200);
  });
  it("stores only a hash of the visitor's intent token, and the intent answer attaches to that entry without leaking whether one exists", async () => {
    const token = "a".repeat(32);
    await register(req("http://x/api/winter-drop", { ...good, intentToken: token }));
    const row = calls.find((x) => x.table === "waitlist_entries" && x.op === "upsert")!.row as Record<string, unknown>;
    expect(row.intent_token_hash).toMatch(/^[a-f0-9]{64}$/); expect(JSON.stringify(row)).not.toContain(token);
    const { POST: intent } = await import("../src/app/api/winter-drop/intent/route");
    expect((await intent(req("http://x/api/winter-drop/intent", { token, intent: "definite" }))).status).toBe(200);
    expect((await intent(req("http://x/api/winter-drop/intent", { token, intent: "buy-now" }))).status).toBe(400);
    expect((await intent(req("http://x/api/winter-drop/intent", { token: "short", intent: "maybe" }))).status).toBe(400);
    expect(calls.some((x) => x.table === "waitlist_entries" && x.op === "update" && (x.row as Record<string, unknown>).purchase_intent === "definite")).toBe(true);
    legalOk = false; expect((await intent(req("http://x/api/winter-drop/intent", { token, intent: "maybe" }))).status).toBe(503);
  });
  it("refuses bots (honeypot), bad input, oversized bodies, rate-limited callers and a campaign that is not open", async () => {
    expect((await register(req("http://x/api/winter-drop", { ...good, website: "http://spam" }))).status).toBe(400);
    expect((await register(req("http://x/api/winter-drop", { ...good, email: "nope" }))).status).toBe(400);
    expect((await register(req("http://x/api/winter-drop", { ...good, padding: "x".repeat(7000) }))).status).toBe(413);
    allow = false; expect((await register(req("http://x/api/winter-drop", good))).status).toBe(429); allow = true;
    expect((await register(req("http://x/api/winter-drop", { ...good, campaign: "gift-box" }))).status).toBe(404);
    expect((await register(req("http://x/api/winter-drop", { ...good, campaign: "__proto__" }))).status).toBe(404);
    expect(calls.length).toBe(0);
  });
  it("takes no registrations while the collection is coming soon or in exclusive early access", async () => {
    for (const state of ["coming_soon", "exclusive_preorder"]) { settings = { state }; expect((await register(req("http://x/api/winter-drop", good))).status, state).toBe(404); }
    expect(calls.length).toBe(0);
  });
  it("a repeated registration gives the identical answer (no way to learn who is registered)", async () => {
    const a = await (await register(req("http://x/api/winter-drop", good))).json();
    const b = await (await register(req("http://x/api/winter-drop", good))).json();
    expect(b).toEqual(a);
  });
});

describe("POST /api/winter-drop/unsubscribe", () => {
  it("accepts only a well-formed token, rate limits, and stops marketing for the matching entry", async () => {
    expect((await unsubscribe(req("http://x/u", { token: "short" }))).status).toBe(400);
    allow = false; expect((await unsubscribe(req("http://x/u", { token: "A".repeat(43) }))).status).toBe(429); allow = true;
    const r = await unsubscribe(req("http://x/u", { token: newToken().token }));
    expect(r.status).toBe(200);
    const up = calls.find((c) => c.table === "waitlist_entries" && c.op === "update")!.row as Record<string, unknown>;
    expect(up).toMatchObject({ status: "unsubscribed", consent: false }); expect(up.unsubscribed_at).toBeTruthy();
    expect(calls.some((c) => c.table === "waitlist_events")).toBe(true);
  });
});

describe("admin routes are authorised server-side", () => {
  it("answer 401 or 403 with no credentials, for reading, exporting and every action", async () => {
    for (const r of [await adminGet(new Request("http://x/api/admin/winter-drop")), await adminGet(new Request("http://x/api/admin/winter-drop?export=full")), await adminPost(req("http://x/api/admin/winter-drop", { action: "purge_due" })), await adminPost(req("http://x/api/admin/winter-drop", { action: "erase", id: "11111111-1111-1111-1111-111111111111" })), await adminPut(new Request("http://x/api/admin/winter-drop", { method: "PUT", body: JSON.stringify({ settings: { state: "public" } }) }))]) {
      expect([401, 403]).toContain(r.status);
    }
    expect(calls.length).toBe(0);
  });
});

describe("early access redemption through /api/checkout", () => {
  const tok = newToken();
  const valid = () => ({ id: "e1", email: "a@x.invalid", status: "active", campaign: "winter-drop", redeem_expires_at: new Date(Date.now() + 86_400_000).toISOString(), redeemed_at: null, redeem_started_at: null });
  const body = (o: Record<string, unknown> = {}) => ({ items: [{ variantId: "v1", quantity: 1 }], earlyAccess: tok.token, ...o });

  describe("paid pre-orders (test mode)", () => {
    const open = { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499, datesConfirmed: true, countdownAt: "2027-02-10", perCustomerLimit: 2 };
    const basket = (q = 1) => req("http://x/api/checkout", { items: [{ variantId: "v1", quantity: q }] });
    const on = () => { (product as Record<string, unknown>).preorderEnabled = true; };
    const off = () => { delete (product as Record<string, unknown>).preorderEnabled; };
    it("is refused until the founder has opened pre-orders with a price (no delivery date needed)", async () => {
      on(); try {
        settings = { state: "register_interest" }; expect((await checkout(basket())).status).toBe(409);
        settings = { ...open, preorderPence: null } as never; expect((await checkout(basket())).status).toBe(409);
        expect(stripeCreate).not.toHaveBeenCalled(); expect(holdCalls.length).toBe(0);
      } finally { off(); }
    });
    it("when open: charges the dashboard price whatever the browser sends, carries the delivery estimate, asks stock-hold to allocate, and respects the per-order limit", async () => {
      on(); try {
        settings = open as never;
        const r = await checkout(new Request("http://x/api/checkout", { method: "POST", body: JSON.stringify({ items: [{ variantId: "v1", quantity: 1 }], unitAmountPence: 1, price: 1 }) }) as never);
        expect(r.status).toBe(200);
        const p = stripeCreate.mock.calls[0][0] as { line_items: { price_data: { unit_amount: number } }[]; custom_text: { submit: { message: string } }; metadata: Record<string, string> };
        expect(p.line_items[0].price_data.unit_amount).toBe(4499); expect(p.custom_text.submit.message).toContain("10 February 2027"); expect(p.metadata.preorder).toBe("1");
        expect((holdCalls[0] as unknown[])[4]).toEqual({ preorder: true });
        expect((await checkout(basket(3))).status).toBe(400);
      } finally { off(); }
    });
    it("an ordinary product is unaffected and never asks for pre-order allocation", async () => {
      settings = open as never; const r = await checkout(req("http://x/api/checkout", { items: [{ variantId: "v9", quantity: 1 }] }));
      expect(r.status).toBe(200); expect((holdCalls[0] as unknown[])[4]).toEqual({ preorder: false });
    });
  });
  it("a Stripe test key on the real site never takes a payment, so a test can never look like a purchase", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc"); vi.stubEnv("VERCEL_ENV", "production");
    const r = await checkout(req("http://x/api/checkout", body())); expect(r.status).toBe(503);
    expect(calls.length).toBe(0); expect(stripeCreate).not.toHaveBeenCalled();
  });
  it("cannot be used while the founder's redemption switch is off, even with a perfectly valid link", async () => {
    entry = valid();
    const r = await checkout(req("http://x/api/checkout", body()));
    expect(r.status).toBe(409); expect(stripeCreate).not.toHaveBeenCalled(); expect(holdCalls.length).toBe(0);
  });
  it("when open, prices exactly one unit at the early access price, ignoring any price sent, and carries the entry into the order", async () => {
    redemptionOn = true; entry = valid();
    const r = await checkout(req("http://x/api/checkout", body({ unitAmountPence: 1, price: 1 })));
    expect(r.status).toBe(200);
    const p = stripeCreate.mock.calls[0][0] as { line_items: { price_data: { unit_amount: number } }[]; metadata: Record<string, string> };
    expect(p.line_items[0].price_data.unit_amount).toBe(4499);
    expect(p.metadata.ea_entry).toBe("e1");
    expect(holdCalls[0][2]).toMatchObject({ earlyAccess: { entry: "e1" } });
    expect(calls.some((c) => c.table === "waitlist_entries" && c.op === "update" && "redeem_started_at" in (c.row as object))).toBe(true);
  });
  it("refuses wrong tokens, expired and used links, two items, another product, and a purchase already in progress", async () => {
    redemptionOn = true;
    entry = null; expect((await checkout(req("http://x/api/checkout", body()))).status).toBe(400);
    expect((await checkout(req("http://x/api/checkout", body({ earlyAccess: "short" })))).status).toBe(400);
    entry = { ...valid(), redeem_expires_at: new Date(Date.now() - 1000).toISOString() }; expect((await checkout(req("http://x/api/checkout", body()))).status).toBe(409);
    entry = { ...valid(), redeemed_at: new Date().toISOString() }; expect((await checkout(req("http://x/api/checkout", body()))).status).toBe(409);
    entry = valid();
    expect((await checkout(req("http://x/api/checkout", body({ items: [{ variantId: "v1", quantity: 2 }] })))).status).toBe(400);
    expect((await checkout(req("http://x/api/checkout", body({ items: [{ variantId: "v9", quantity: 1 }] })))).status).toBe(400);
    claimed = false; expect((await checkout(req("http://x/api/checkout", body()))).status).toBe(409);
    expect(stripeCreate).not.toHaveBeenCalled();
  });
  it("respects the per-customer limit and the early access allocation", async () => {
    redemptionOn = true; entry = valid();
    expect((await checkout(req("http://x/api/checkout", body({ items: [{ variantId: "v1", quantity: 2 }] })))).status).toBe(400);   // limit 1
    settings = { perCustomerLimit: 2 };
    expect((await checkout(req("http://x/api/checkout", body({ items: [{ variantId: "v1", quantity: 2 }] })))).status).toBe(200);
    expect((stripeCreate.mock.calls[0][0] as { line_items: { quantity: number }[] }).line_items[0].quantity).toBe(2);
  });
  it("is refused when the launch state is not exclusive pre-orders, even with the switch on", async () => {
    redemptionOn = true; entry = valid(); settings = { state: "register_interest", redemptionEnabled: true };
    const r = await checkout(req("http://x/api/checkout", body())); expect(r.status).toBe(409); expect(stripeCreate).not.toHaveBeenCalled();
  });
  it("an ordinary checkout is unaffected (full catalogue price, no early access fields)", async () => {
    const r = await checkout(req("http://x/api/checkout", { items: [{ variantId: "v1", quantity: 1 }] }));
    expect(r.status).toBe(200);
    const p = stripeCreate.mock.calls[0][0] as { line_items: { price_data: { unit_amount: number } }[]; metadata: Record<string, string> };
    expect(p.line_items[0].price_data.unit_amount).toBe(5999); expect(p.metadata.ea_entry).toBeUndefined();
  });
  it("the hash is what is looked up (a token is never stored or queried in the clear)", () => { expect(hashToken(tok.token)).toBe(tok.hash); });
});

describe("registration reward code (£5 off the standard price)", () => {
  const code = "WINTER-ABCDE-23456";
  const row = (o: Record<string, unknown> = {}) => ({ id: "e1", campaign: "winter-drop", erased_at: null, discount_pence: 500, discount_redeemed_at: null, ...o });
  const withCode = (extra: Record<string, unknown> = {}) => req("http://x/api/checkout", { items: [{ variantId: "v1", quantity: 1 }], discountCode: code, ...extra });
  it("a new registration stores exactly one personal code worth £5 and emails it", async () => {
    await register(req("http://x/api/winter-drop", good));
    const up = calls.find((c) => c.table === "waitlist_entries" && c.op === "upsert")!;
    expect((up.row as Record<string, unknown>).discount_code).toMatch(/^WINTER-[A-Z0-9]{5}-[A-Z0-9]{5}$/); expect((up.row as Record<string, unknown>).discount_pence).toBe(500);
    expect(up.opts).toMatchObject({ ignoreDuplicates: true });   // a repeat registration inserts nothing, so it can never mint a second code
    expect((deliver.mock.calls[0][2] as { text: string }).text).toMatch(/£5/);
  });
  it("takes £5 off ONE unit at the standard price and stays out of Stripe promotion codes", async () => {
    entry = row();
    const r = await checkout(withCode({ unitAmountPence: 1 }));
    expect(r.status).toBe(200);
    const p = stripeCreate.mock.calls[0][0] as { line_items: { price_data: { unit_amount: number } }[]; allow_promotion_codes: boolean; metadata: Record<string, string> };
    expect(p.line_items[0].price_data.unit_amount).toBe(5499); expect(p.allow_promotion_codes).toBe(false); expect(p.metadata.disc_entry).toBe("e1"); expect(p.metadata.disc_pence).toBe("500");
    expect(holdCalls[0][2]).toMatchObject({ registrantDiscount: { entry: "e1", pence: 500 } });
    expect(calls.some((c) => c.table === "waitlist_entries" && c.op === "update" && "discount_started_at" in (c.row as object))).toBe(true);
  });
  it("never applies to pre-order pricing (no stacking)", async () => {
    entry = row(); (product as Record<string, unknown>).preorderEnabled = true;
    try { settings = { state: "preorder_open", redemptionEnabled: true, preorderPence: 5499, perCustomerLimit: 2 } as never; const r = await checkout(withCode()); expect(r.status).toBe(409); expect(stripeCreate).not.toHaveBeenCalled(); }
    finally { delete (product as Record<string, unknown>).preorderEnabled; }
  });
  it("is refused for another product, two units, an unknown, erased or already used code, and a code in use elsewhere", async () => {
    entry = row();
    expect((await checkout(req("http://x/api/checkout", { items: [{ variantId: "v9", quantity: 1 }], discountCode: code }))).status).toBe(400);
    expect((await checkout(req("http://x/api/checkout", { items: [{ variantId: "v1", quantity: 2 }], discountCode: code }))).status).toBe(400);
    expect((await checkout(withCode({ discountCode: "nope" }))).status).toBe(400);
    entry = null; expect((await checkout(withCode())).status).toBe(400);
    entry = row({ erased_at: "2027-01-01" }); expect((await checkout(withCode())).status).toBe(400);
    entry = row({ discount_redeemed_at: "2027-01-01T00:00:00Z" }); expect((await checkout(withCode())).status).toBe(409);
    entry = row(); claimed = false; expect((await checkout(withCode())).status).toBe(409);
    expect(stripeCreate).not.toHaveBeenCalled();
  });
  it("can be switched off by the founder", async () => {
    entry = row(); settings = { registrantDiscountEnabled: false } as never;
    expect((await checkout(withCode())).status).toBe(409); expect(stripeCreate).not.toHaveBeenCalled();
  });
});

describe("a live Stripe key outside the real site", () => {
  it("never creates a checkout session (previews and staging cannot reach live payments)", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_abc"); vi.stubEnv("VERCEL_ENV", "preview"); vi.stubEnv("NODE_ENV", "production");
    try {
      const r = await checkout(req("http://x/api/checkout", { items: [{ variantId: "v9", quantity: 1 }] })); expect(r.status).toBe(503);
      expect(stripeCreate).not.toHaveBeenCalled();
    } finally { vi.unstubAllEnvs(); }
  });
});
