import { describe, expect, it } from "vitest";
import {
  DEFAULT_VAT, addDays, addMonths, assess, dedupeSales, endOfMonth, historicalToSales, ledgerToSales, mergeVat, ordersToSales, parseLedgerText, parsePounds, parseVatConfig,
  type SaleRow,
} from "@/lib/vat-monitor";

const sale = (date: string, amountPence: number, over: Partial<SaleRow> = {}): SaleRow => ({ channel: "website", ref: `${date}-${amountPence}-${Math.random()}`, date, amountPence, treatment: "standard", source: "orders", ...over });
const months = (from: [number, number], n: number, pence: number) =>
  Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(from[0], from[1] - 1 + i, 15)); return sale(d.toISOString().slice(0, 10), pence, { ref: `m${i}` }); });

describe("dates", () => {
  it("clamps month arithmetic and handles leap years", () => {
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2026-12-06", -12)).toBe("2025-12-06");
    expect(endOfMonth("2024-02-10")).toBe("2024-02-29");
    expect(addDays("2026-12-06", 30)).toBe("2027-01-05");
  });
});

describe("configuration", () => {
  it("defaults to the founder's four levels and the current GOV.UK thresholds, not registered", () => {
    expect(DEFAULT_VAT.warnings.map((w) => w.atPence)).toEqual([6_000_000, 7_500_000, 8_500_000, 9_000_000]);
    expect(DEFAULT_VAT.registrationThresholdPence).toBe(9_000_000);
    expect(DEFAULT_VAT.deregistrationThresholdPence).toBe(8_800_000);
    expect(DEFAULT_VAT.registered).toBe(false);
    expect(DEFAULT_VAT.futureWindowDays).toBe(30);
  });
  it("accepts changed thresholds, sorts levels, and rejects nonsense", () => {
    const ok = parseVatConfig({ ...DEFAULT_VAT, registrationThresholdPence: 10_000_000, deregistrationThresholdPence: 9_500_000, warnings: [{ atPence: 9_000_000, label: "B" }, { atPence: 5_000_000, label: "A" }] });
    expect(ok.ok && ok.value.warnings.map((w) => w.label)).toEqual(["A", "B"]);
    expect(parseVatConfig({ ...DEFAULT_VAT, deregistrationThresholdPence: 9_500_000 }).ok).toBe(false);
    expect(parseVatConfig({ ...DEFAULT_VAT, warnings: [{ atPence: 1, label: "x" }, { atPence: 1, label: "y" }] }).ok).toBe(false);
    expect(parseVatConfig({ ...DEFAULT_VAT, warnings: Array.from({ length: 9 }, (_, i) => ({ atPence: i + 1, label: "x" })) }).ok).toBe(false);
    expect(parseVatConfig({ ...DEFAULT_VAT, expectedNextWindowPence: 100, expectedUpdatedOn: null }).ok).toBe(false);
    expect(parseVatConfig({ ...DEFAULT_VAT, futureWindowDays: 0 }).ok).toBe(false);
    expect(parseVatConfig("nope").ok).toBe(false);
  });
  it("falls back to defaults field by field when a stored value is damaged", () => {
    const m = mergeVat({ registrationThresholdPence: "ninety", warnings: DEFAULT_VAT.warnings, registered: true });
    expect(m.registrationThresholdPence).toBe(9_000_000);
    expect(m.registered).toBe(true);
    expect(mergeVat(null)).toEqual(DEFAULT_VAT);
  });
});

describe("source tables to rows", () => {
  it("counts only paid live website orders, net of refunds, and excludes Stripe test mode", () => {
    const { sales, testExcluded } = ordersToSales([
      { stripe_session_id: "cs_live_1", order_number: 1001, total_pence: 5000, refunded_pence: 0, payment_status: "paid", paid_at: "2026-11-02T10:00:00Z" },
      { stripe_session_id: "cs_test_9", order_number: 1002, total_pence: 9999, payment_status: "paid", paid_at: "2026-11-02T10:00:00Z" },
      { stripe_session_id: "cs_live_3", order_number: 1003, total_pence: 4000, refunded_pence: 1500, payment_status: "partially_refunded", paid_at: "2026-11-03T10:00:00Z" },
      { stripe_session_id: "cs_live_4", order_number: 1004, total_pence: 4000, refunded_pence: 4000, payment_status: "refunded", paid_at: "2026-11-03T10:00:00Z" },
      { stripe_session_id: "cs_live_5", order_number: 1005, total_pence: 4000, payment_status: "pending", created_at: "2026-11-03T10:00:00Z" },
    ]);
    expect(testExcluded).toBe(1);
    expect(sales.map((s) => [s.ref, s.amountPence])).toEqual([["1001", 5000], ["1003", 2500]]);
  });
  it("maps Shopify history: drops refunded and voided, removes any tax, flags uncertain rows, skips non-GBP", () => {
    const r = historicalToSales([
      { source: "shopify", source_order: "#1001", ordered_at: "2026-01-05T09:00:00Z", total_pence: 6000, tax_pence: 0, financial_status: "paid", currency: "GBP" },
      { source: "shopify", source_order: "#1002", ordered_at: "2026-01-06T09:00:00Z", total_pence: 6000, financial_status: "refunded" },
      { source: "shopify", source_order: "#1003", ordered_at: "2026-01-07T09:00:00Z", total_pence: 6000, financial_status: "voided" },
      { source: "shopify", source_order: "#1004", ordered_at: "2026-01-08T09:00:00Z", total_pence: 6000, tax_pence: 1000, financial_status: "partially_refunded" },
      { source: "shopify", source_order: "#1005", ordered_at: "2026-01-09T09:00:00Z", total_pence: 6000, financial_status: "paid", currency: "USD" },
    ]);
    expect(r.sales.map((s) => [s.ref, s.amountPence])).toEqual([["#1001", 6000], ["#1004", 5000]]);
    expect(r.uncertain).toBe(1);
    expect(r.nonGbp).toBe(1);
  });
  it("ignores ledger rows with an unknown channel or no amount", () => {
    expect(ledgerToSales([{ channel: "ebay", external_ref: "a", sold_on: "2026-01-01", amount_pence: 100 }, { channel: "wholesale", external_ref: "b", sold_on: "2026-01-01", amount_pence: 0 }, { channel: "wholesale", external_ref: "c", sold_on: "2026-01-01", amount_pence: 100, treatment: "zero" }]))
      .toMatchObject([{ channel: "wholesale", ref: "c", treatment: "zero", source: "ledger" }]);
  });
});

describe("no double counting", () => {
  it("collapses the same channel and reference to the highest-priority source", () => {
    const { sales, report } = dedupeSales([
      sale("2026-01-05", 6000, { channel: "shopify", ref: "#1042", source: "ledger" }),
      sale("2026-01-05", 6000, { channel: "shopify", ref: "1042", source: "historical" }),
      sale("2026-01-06", 100, { channel: "wholesale", ref: "W1", source: "ledger" }),
    ]);
    expect(sales).toHaveLength(2);
    expect(sales.find((s) => s.channel === "shopify")?.source).toBe("historical");
    expect(report.dropped).toEqual([{ channel: "shopify", ref: "1042", keptFrom: "historical", droppedFrom: "ledger" }]);
  });
  it("is stable however the rows arrive", () => {
    const a = sale("2026-01-05", 6000, { channel: "shopify", ref: "#7", source: "ledger" });
    const b = sale("2026-01-05", 6000, { channel: "shopify", ref: "#7", source: "historical" });
    expect(dedupeSales([a, b]).sales[0].source).toBe("historical");
    expect(dedupeSales([b, a]).sales[0].source).toBe("historical");
  });
  it("flags, but keeps, the same reference and amount in two channels, and Shopify rows after the website went live", () => {
    const { sales, report } = dedupeSales([
      sale("2026-02-01", 7000, { channel: "shopify", ref: "#2001", source: "historical" }),
      sale("2026-02-01", 7000, { channel: "website", ref: "2001", source: "orders" }),
    ], "2026-01-15");
    expect(sales).toHaveLength(2);
    expect(report.possible).toHaveLength(1);
    expect(report.overlap).toEqual([{ channel: "shopify", ref: "#2001", date: "2026-02-01" }]);
  });
  it("does not treat two different orders with the same short number across channels and amounts as one", () => {
    const { report } = dedupeSales([sale("2026-02-01", 7000, { channel: "shopify", ref: "#2001", source: "historical" }), sale("2026-02-01", 8000, { channel: "website", ref: "2001", source: "orders" })]);
    expect(report.possible).toHaveLength(0);
  });
});

describe("rolling 12-month turnover and early warnings", () => {
  it("sums exactly the twelve months to today, across channels", () => {
    const rows = [...months([2025, 12], 12, 700_000), sale("2025-11-30", 5_000_000, { ref: "too-old" }), sale("2026-11-15", 100_000, { channel: "tiktok_shop", ref: "tt", source: "ledger" })];
    const a = assess(rows, DEFAULT_VAT, "2026-11-30");
    expect(a.trailing12Pence).toBe(12 * 700_000 + 100_000);
    expect(a.byChannel.find((c) => c.channel === "tiktok_shop")).toMatchObject({ pence: 100_000, rows: 1 });
    expect(a.headroomPence).toBe(9_000_000 - 8_500_000);
  });
  it("reports the highest early-warning level reached, and 'clear' below the first", () => {
    expect(assess(months([2026, 1], 6, 500_000), DEFAULT_VAT, "2026-12-06")).toMatchObject({ state: "clear", level: null });
    const w = assess(months([2025, 12], 12, 700_000), DEFAULT_VAT, "2026-11-30");   // 84,000
    expect(w.state).toBe("warning");
    expect(w.level?.label).toBe("Prepare");
    expect(w.levels.map((l) => l.reached)).toEqual([true, true, false, false]);
    const hi = assess(months([2025, 12], 12, 715_000), DEFAULT_VAT, "2026-11-30"); // 85,800
    expect(hi.level?.label).toBe("Act soon");
  });
  it("sitting exactly on the threshold is a warning, not a breach (the rule says OVER)", () => {
    const a = assess([sale("2026-06-01", 9_000_000)], DEFAULT_VAT, "2026-12-06");
    expect(a.level?.label).toBe("At the threshold");
    expect(a.state).toBe("warning");
    expect(assess([sale("2026-06-01", 9_000_001)], DEFAULT_VAT, "2026-12-06").state).toBe("over");
  });
  it("finds the first month end that went over, with the notify-by and effective dates", () => {
    const a = assess(months([2025, 11], 13, 800_000), DEFAULT_VAT, "2026-12-06");
    expect(a.monthEnds[0].monthEnd).toBe("2026-11-30");
    expect(a.monthEnds.find((m) => m.monthEnd === "2026-09-30")?.over).toBe(false);   // 11 months = 88,000
    expect(a.breach).toEqual({ monthEnd: "2026-10-31", pence: 9_600_000, notifyBy: "2026-11-30", effectiveFrom: "2026-12-01" });
    expect(a.state).toBe("over");
  });
  it("refunds and credit notes reduce turnover; exempt and out-of-scope sales are excluded", () => {
    const a = assess([sale("2026-06-01", 1_000_000), sale("2026-06-02", -200_000, { ref: "R1" }), sale("2026-06-03", 5_000_000, { treatment: "exempt", ref: "e" }), sale("2026-06-04", 3_000_000, { treatment: "outside", ref: "o" }), sale("2026-06-05", 100_000, { treatment: "zero", ref: "z" })], DEFAULT_VAT, "2026-12-06");
    expect(a.trailing12Pence).toBe(900_000);
    expect(a.excludedNonTaxablePence).toBe(8_000_000);
  });
  it("uses the configured thresholds, so a legislative change needs no code", () => {
    const rows = months([2025, 12], 12, 800_000);                                   // 96,000
    expect(assess(rows, DEFAULT_VAT, "2026-11-30").state).toBe("over");
    expect(assess(rows, { ...DEFAULT_VAT, registrationThresholdPence: 12_000_000, warnings: [{ atPence: 10_000_000, label: "x" }] }, "2026-11-30").state).toBe("clear");
  });
  it("projects months to the threshold from the last three complete months", () => {
    const a = assess([...months([2026, 9], 3, 600_000)], { ...DEFAULT_VAT }, "2026-12-06");  // Sep, Oct, Nov at 6,000
    expect(a.runRate.monthlyPence).toBe(600_000);
    expect(a.runRate.monthsToThreshold).toBe(Math.round(((9_000_000 - 1_800_000) / 600_000) * 10) / 10);
  });
  it("never reports a breach for an empty ledger", () => {
    const a = assess([], DEFAULT_VAT, "2026-12-06");
    expect(a).toMatchObject({ trailing12Pence: 0, state: "clear", breach: null });
    expect(a.monthEnds).toHaveLength(13);
  });
});

describe("the separate 30-day expected-turnover test", () => {
  it("is triggered by a forecast above the threshold on its own, with the date to register by", () => {
    const cfg = { ...DEFAULT_VAT, expectedNextWindowPence: 9_500_000, expectedUpdatedOn: "2026-12-01", expectedNote: "Large wholesale order confirmed" };
    const a = assess([], cfg, "2026-12-06");
    expect(a.futureTest).toMatchObject({ over: true, stale: false, mustRegisterBy: "2026-12-31" });
    expect(a.state).toBe("over");
  });
  it("is not triggered at or below the threshold, and an old estimate is marked stale", () => {
    expect(assess([], { ...DEFAULT_VAT, expectedNextWindowPence: 9_000_000, expectedUpdatedOn: "2026-12-01" }, "2026-12-06").futureTest.over).toBe(false);
    expect(assess([], { ...DEFAULT_VAT, expectedNextWindowPence: 100, expectedUpdatedOn: "2026-10-01" }, "2026-12-06").futureTest.stale).toBe(true);
    expect(assess([], DEFAULT_VAT, "2026-12-06").futureTest).toMatchObject({ expectedPence: null, over: false, mustRegisterBy: null });
  });
  it("follows the configured window length", () => {
    const a = assess([], { ...DEFAULT_VAT, futureWindowDays: 14, expectedNextWindowPence: 9_500_000, expectedUpdatedOn: "2026-12-01" }, "2026-12-06");
    expect(a.futureTest.mustRegisterBy).toBe("2026-12-15");
  });
});

describe("ledger entry parsing", () => {
  it("reads the CSV a founder would paste", () => {
    const { entries, errors } = parseLedgerText(`date, channel, reference, amount, treatment, note
2026-03-14, tiktok_shop, TT-2026-03-14, "1,234.50"
14/03/2026, in person, market-2026-03-14, £312.00, standard, Brick Lane market
2026-03-15, wholesale, INV-77, -120.00, standard, credit note
# a comment`);
    expect(errors).toEqual([]);
    expect(entries).toEqual([
      { channel: "tiktok_shop", external_ref: "TT-2026-03-14", sold_on: "2026-03-14", amount_pence: 123_450, treatment: "standard", note: null },
      { channel: "in_person", external_ref: "market-2026-03-14", sold_on: "2026-03-14", amount_pence: 31_200, treatment: "standard", note: "Brick Lane market" },
      { channel: "wholesale", external_ref: "INV-77", sold_on: "2026-03-15", amount_pence: -12_000, treatment: "standard", note: "credit note" },
    ]);
  });
  it("refuses website rows (they come from orders), bad dates, bad amounts and duplicate references", () => {
    const { entries, errors } = parseLedgerText(`2026-03-14, website, 1001, 10.00
2026-13-40, wholesale, A, 10.00
2026-03-14, wholesale, B, ten
2026-03-14, wholesale, C, 0
2026-03-14, wholesale, D, 5.00, taxable
2026-03-14, wholesale, E, 5.00
2026-03-15, wholesale, e, 6.00
short, line`);
    expect(errors.some((e) => /cannot be typed in/.test(e.message))).toBe(true);
    expect(errors.filter((e) => e.line > 0)).toHaveLength(6);
    expect(entries.map((e) => e.external_ref)).toEqual(["E"]);
    expect(errors.some((e) => /appears twice/.test(e.message))).toBe(true);
  });
  it("accepts a tab-separated paste from a spreadsheet", () => {
    const r = parseLedgerText("2026-03-14\ttiktok_shop\tTT-1\t1,234.50\n2026-03-15\twholesale\tINV-2\t80.00\tzero");
    expect(r.errors).toEqual([]);
    expect(r.entries.map((e) => [e.external_ref, e.amount_pence, e.treatment])).toEqual([["TT-1", 123_450, "standard"], ["INV-2", 8000, "zero"]]);
  });
  it("parses pounds strictly", () => {
    expect(parsePounds("£1,234.5")).toBe(123_450);
    expect(parsePounds("1e5")).toBeNull();
    expect(parsePounds("12.345")).toBeNull();
    expect(parsePounds("-0.50")).toBe(-50);
  });
  it("caps the number of rows", () => {
    const text = Array.from({ length: 502 }, (_, i) => `2026-01-01, other, R${i}, 1.00`).join("\n");
    const r = parseLedgerText(text);
    expect(r.entries).toHaveLength(500);
    expect(r.errors.some((e) => e.message === "Too many rows.")).toBe(true);
  });
});
