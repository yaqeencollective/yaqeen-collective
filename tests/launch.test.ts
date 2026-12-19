import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, budgetOf, csvCell, demandByProduct, giftPieceDemand, irrecoverableVatPence, landedCostPence, marginOf, planWarnings, popularGiftCombos, waitlistCsv, type LaunchItem, type WaitEntry } from "@/lib/launch";
import { parseGiftBox, parseGiftPreset, parseGiftSettings, parseLaunchItem, parseLaunchSettings, parseProductPatch } from "@/lib/admin-validate";
import { requireAdmin } from "@/lib/admin-auth";
import { configFromRows } from "@/lib/gifts/load";

const item = (o: Partial<LaunchItem> = {}): LaunchItem => ({ productHandle: "djellaba", unitCostPence: 2200, shippingPerUnitPence: 300, dutyPerUnitPence: 400, otherPerUnitPence: 100, proposedRetailPence: 5499, plannedOrderQty: 5, incomingQty: 0, stage: "quoted", ...o });
const S = DEFAULT_SETTINGS;

describe("launch maths", () => {
  it("landed cost adds shipping, duty and other; null without a quote", () => {
    expect(landedCostPence(item())).toBe(3000);
    expect(landedCostPence(item({ unitCostPence: null }))).toBeNull();
  });
  it("while NOT VAT-registered, supplier VAT and import VAT are real costs in landed cost and margin", () => {
    const vat = item({ supplierVatPerUnitPence: 440, importVatPerUnitPence: 180 });
    expect(irrecoverableVatPence(vat)).toBe(620);
    expect(landedCostPence(vat)).toBe(3000 + 620);
    const m = marginOf(vat, S)!;                                  // vatRegistered unset = unregistered
    expect(m.landedPence).toBe(3620);
    expect(m.irrecoverableVatPence).toBe(620);
    expect(m.grossPence).toBe(5499 - 3620);
    expect(budgetOf([item({ supplierVatPerUnitPence: 440, importVatPerUnitPence: 180, stage: "ordered", plannedOrderQty: 2 })], S).committedPence).toBe(7240);
  });
  it("once registered, reclaimable input VAT is left out of cost", () => {
    const vat = item({ supplierVatPerUnitPence: 440, importVatPerUnitPence: 180 });
    expect(irrecoverableVatPence(vat, true)).toBe(0);
    expect(landedCostPence(vat, true)).toBe(3000);
    expect(marginOf(vat, { ...S, vatRegistered: true })!.landedPence).toBe(3000);
  });
  it("items saved before VAT fields existed cost exactly what they did", () => {
    expect(landedCostPence(item())).toBe(3000);
    expect(irrecoverableVatPence({})).toBe(0);
  });
  it("the launch item parser accepts the VAT fields and defaults them to zero", () => {
    const base = { productHandle: "djellaba", stage: "quoted", unitCostPence: 2200 };
    const p = parseLaunchItem({ ...base, supplierVatPerUnitPence: 440, importVatPerUnitPence: 180 });
    expect(p.ok && p.row).toMatchObject({ supplier_vat_per_unit_pence: 440, import_vat_per_unit_pence: 180 });
    const d = parseLaunchItem(base);
    expect(d.ok && d.row).toMatchObject({ supplier_vat_per_unit_pence: 0, import_vat_per_unit_pence: 0 });
    expect(parseLaunchItem({ ...base, importVatPerUnitPence: -1 }).ok).toBe(false);
  });
  it("gross and contribution margin after payment fee, packaging and postage", () => {
    const m = marginOf(item(), { ...S, packagingPerOrderPence: 100, postagePerOrderPence: 300 })!;
    expect(m.grossPence).toBe(2499);
    expect(m.grossPct).toBe(45.4);
    expect(m.feePence).toBe(Math.round(5499 * 0.015) + 20); // 102
    expect(m.contributionPence).toBe(2499 - 102 - 100 - 300);
    expect(m.breakEvenUnits).toBe(Math.ceil((3000 * 5) / m.contributionPence));
    expect(marginOf(item({ proposedRetailPence: null }), S)).toBeNull();
  });
  it("budget separates committed from planned and flags overspend; researching and dropped cost nothing", () => {
    const items = [item({ productHandle: "a", stage: "ordered", plannedOrderQty: 4 }), item({ productHandle: "b", stage: "approved", plannedOrderQty: 3 }), item({ productHandle: "c", stage: "dropped", plannedOrderQty: 99 }), item({ productHandle: "d", stage: "researching", plannedOrderQty: 0 })];
    const b = budgetOf(items, S);
    expect(b).toMatchObject({ committedPence: 12000, plannedPence: 9000, totalPence: 21000, remainingPence: 9000, over: false });
    expect(budgetOf([item({ plannedOrderQty: 11 })], S)).toMatchObject({ totalPence: 33000, over: true, remainingPence: -3000 });
  });
  it("an item with a quantity but no quote makes the total a floor and is named", () => {
    const b = budgetOf([item({ productHandle: "x", unitCostPence: null, plannedOrderQty: 6 })], S);
    expect(b.unquoted).toEqual(["x"]);
    expect(b.totalPence).toBe(0);
  });
  it("warns on MOQ, loss-making and thin margins", () => {
    expect(planWarnings(item({ moq: 10, plannedOrderQty: 5 }), S).join(" ")).toMatch(/minimum of 10/);
    expect(planWarnings(item({ proposedRetailPence: 3000 }), S).join(" ")).toMatch(/loses money/);
    expect(planWarnings(item({ proposedRetailPence: 3600 }), S).join(" ")).toMatch(/thin/);
    expect(planWarnings(item({ proposedRetailPence: null }), S).join(" ")).toMatch(/No proposed retail/);
  });
});

describe("demand", () => {
  const e = (o: Partial<WaitEntry>): WaitEntry => ({ kind: "product", email: "a@example.invalid", productHandle: "djellaba", colour: "Obsidian Black", size: "L", status: "active", ...o });
  const entries = [e({}), e({ email: "b@example.invalid", size: "M", consent: true }), e({ email: "c@example.invalid", colour: "Desert Taupe", size: "L" }), e({ email: "A@example.invalid", colour: null, size: null }), e({ email: "gone@example.invalid", status: "removed" })];
  it("counts colours, sizes, the matrix, people and consent; excludes removed", () => {
    const [d] = demandByProduct(entries, S);
    expect(d.registrations).toBe(4);
    expect(d.people).toBe(3);
    expect(d.withConsent).toBe(1);
    expect(d.colours[0]).toEqual({ label: "Obsidian Black", count: 2 });
    expect(d.sizes.find((s) => s.label === "L")?.count).toBe(2);
    expect(d.matrix.find((m) => m.colour === "Any")?.count).toBe(1);
    expect(d.estimatedUnits).toBe(Math.ceil(3 * 0.1));
  });
  it("groups the same gift pieces in any order as one combination", () => {
    const g = (items: string[], box = "large") => ({ kind: "gift_box" as const, email: "x@example.invalid", gift: { boxId: box, items: items.map((title) => ({ title, quantity: 1 })) } });
    const combos = popularGiftCombos([g(["Quran", "Mat"]), g(["Mat", "Quran"]), g(["Quran"]), g(["Quran", "Mat"], "medium")]);
    expect(combos[0].count).toBe(2);
    expect(combos).toHaveLength(3);
    expect(giftPieceDemand([g(["Quran", "Mat"]), g(["Quran"])])[0]).toEqual({ label: "Quran", count: 2 });
  });
});

describe("CSV export", () => {
  it("neutralises formula injection and escapes quotes", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    for (const s of ["+1", "-1", "@a", "\tx"]) expect(csvCell(s).startsWith(`"'`)).toBe(true);
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });
  it("writes one row per entry with a header", () => {
    const csv = waitlistCsv([{ kind: "product", email: "a@example.invalid", productHandle: "djellaba", colour: "Obsidian Black", size: "L", consent: true, createdAt: "2026-12-06", status: "active" }]);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"a@example.invalid"');
    expect(lines[1]).toContain('"yes"');
  });
});

describe("admin validation", () => {
  it("launch items: numbers are whole, stage known, links are http(s)", () => {
    expect(parseLaunchItem({ productHandle: "djellaba", stage: "quoted", unitCostPence: 2200, plannedOrderQty: 5 })).toMatchObject({ ok: true });
    expect(parseLaunchItem({ productHandle: "djellaba", stage: "nope" }).ok).toBe(false);
    expect(parseLaunchItem({ productHandle: "djellaba", stage: "quoted", unitCostPence: -1 }).ok).toBe(false);
    expect(parseLaunchItem({ productHandle: "djellaba", stage: "quoted", unitCostPence: 12.5 }).ok).toBe(false);
    expect(parseLaunchItem({ productHandle: "djellaba", stage: "quoted", supplierUrl: "javascript:alert(1)" }).ok).toBe(false);
    expect(parseLaunchItem({ productHandle: "Bad Handle", stage: "quoted" }).ok).toBe(false);
  });
  it("settings bounds", () => {
    expect(parseLaunchSettings({ budgetPence: 30000, paymentFeeBps: 150, paymentFeeFixedPence: 20, packagingPerOrderPence: 0, postagePerOrderPence: 0, waitlistConversionPct: 10 }).ok).toBe(true);
    expect(parseLaunchSettings({ budgetPence: 30000, paymentFeeBps: 150, paymentFeeFixedPence: 20, packagingPerOrderPence: 0, postagePerOrderPence: 0, waitlistConversionPct: 101 }).ok).toBe(false);
  });
  it("availability patches reject impossible combinations", () => {
    expect(parseProductPatch({ handle: "djellaba", lifecycle: "launching_soon" }).ok).toBe(true);
    expect(parseProductPatch({ handle: "djellaba", lifecycle: "coming_soon", purchasable: true }).ok).toBe(false);
    expect(parseProductPatch({ handle: "djellaba", purchasable: "yes" }).ok).toBe(false);
    expect(parseProductPatch({ handle: "djellaba" }).ok).toBe(false);
  });
  it("gift settings: purchasing must be a real boolean; tiers bounded", () => {
    expect(parseGiftSettings({ purchasingEnabled: "true" }).ok).toBe(false);
    expect(parseGiftSettings({ purchasingEnabled: true })).toMatchObject({ ok: true });
    expect(parseGiftSettings({ tiers: [{ minItems: 3, percent: 10 }] }).ok).toBe(true);
    expect(parseGiftSettings({ tiers: [{ minItems: 3, percent: 90 }] }).ok).toBe(false);
  });
  it("gift boxes and presets", () => {
    expect(parseGiftBox({ id: "medium", title: "Medium", capacityUnits: 10, pricePence: 0 }).ok).toBe(true);
    expect(parseGiftBox({ id: "Medium!", title: "x", capacityUnits: 10 }).ok).toBe(false);
    expect(parseGiftBox({ id: "m", title: "x", capacityUnits: 0 }).ok).toBe(false);
    expect(parseGiftPreset({ key: "royal", title: "Royal", boxId: "large", audience: "men", status: "live", items: [{ category: "quran", options: { Colour: "Black" } }] }).ok).toBe(true);
    expect(parseGiftPreset({ key: "royal", title: "Royal", boxId: "large", audience: "men", status: "live", items: [{ category: "lamp" }] }).ok).toBe(false);
  });
});

describe("admin guard", () => {
  const client = (user: { id: string } | null, admin: boolean) => () => ({
    auth: { getUser: async () => ({ data: { user }, error: user ? null : new Error("x") }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: admin ? { user_id: "u" } : null, error: null }) }) }) }),
  });
  const req = (h?: string) => new Request("http://x/api/admin/launch", { headers: h ? { authorization: h } : {} });
  it("no token, bad token and non-admin are refused; an admin passes", async () => {
    expect(await requireAdmin(req(), client({ id: "u" }, true))).toMatchObject({ ok: false, status: 401 });
    expect(await requireAdmin(req("Bearer bad"), client(null, false))).toMatchObject({ ok: false, status: 401 });
    expect(await requireAdmin(req("Bearer t"), client({ id: "u" }, false))).toMatchObject({ ok: false, status: 403 });
    expect(await requireAdmin(req("Bearer t"), client({ id: "u" }, true))).toMatchObject({ ok: true, userId: "u" });
  });
  it("answers 503 with no database and never reads anything", async () => {
    delete process.env.COMMERCE_PROVIDER;
    expect(await requireAdmin(req("Bearer t"))).toMatchObject({ ok: false, status: 503 });
  });
});

describe("gift config from dashboard rows", () => {
  it("never turns purchasing on unless the settings row says true, and falls back to local boxes when none are saved", () => {
    expect(configFromRows({}).purchasingEnabled).toBe(false);
    expect(configFromRows({ settings: { purchasing_enabled: "true" } }).purchasingEnabled).toBe(false);
    expect(configFromRows({ settings: { purchasing_enabled: true } }).purchasingEnabled).toBe(true);
    expect(configFromRows({ settings: { purchasing_enabled: false } }).boxes.length).toBeGreaterThan(0);
  });
  it("maps box rows and ignores inactive ones", () => {
    const c = configFromRows({ boxes: [{ id: "tiny", title: "Tiny", capacity_units: 4, price_pence: 250, purchasable: true, position: 1 }, { id: "old", title: "Old", capacity_units: 4, active: false }] });
    expect(c.boxes.map((b) => b.id)).toEqual(["tiny"]);
    expect(c.boxes[0]).toMatchObject({ capacityUnits: 4, pricePence: 250, purchasable: true });
  });
});
