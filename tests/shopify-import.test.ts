import { describe, expect, it } from "vitest";
import { customersFromCsv, ordersFromCsv, productsFromCsv, records } from "../scripts/lib/shopify-import.mjs";

// All data below is synthetic (reserved example.invalid addresses).
const PRODUCTS = `Handle,Title,Option1 Value,Option2 Value,Variant SKU,Variant Inventory Tracker,Variant Inventory Qty,Variant Price,Image Src
white-thobe,"White Thobe, Saudi",M,,THB-W-M,shopify,12,49.99,https://x.example/a.jpg
white-thobe,,L,,THB-W-L,shopify,-2,49.99,
white-thobe,,,,,,,,https://x.example/b.jpg
plain-kufi,Kufi,Default Title,,,,,19.99,
`;
const CUSTOMERS = `Email,First Name,Last Name,Accepts Email Marketing,Total Spent,Total Orders,Address1
Buyer@Example.invalid,Test,Buyer,yes,£120.50,3,1 Private Street
nomarketing@example.invalid,No,Marketing,no,10,1,2 Private Street
buyer@example.invalid,Dup,Dup,yes,1,1,
not-an-email,Bad,Row,yes,0,0,
`;
const ORDERS = `Name,Email,Financial Status,Fulfillment Status,Currency,Subtotal,Shipping,Taxes,Total,Discount Amount,Created at,Lineitem quantity,Lineitem name,Lineitem price,Lineitem sku,Billing Name,Shipping Address1
#1001,buyer@example.invalid,paid,fulfilled,GBP,49.99,3.95,0,53.94,0,2025-11-02 10:00:00 +0000,1,White Thobe - M,49.99,THB-W-M,Test Buyer,1 Private Street
#1001,,,,,,,,,,,2,Kufi,19.99,,,
#1002,second@example.invalid,paid,unfulfilled,GBP,19.99,3.95,0,23.94,0,not a date,1,Kufi,19.99,,Other,Elsewhere
`;

describe("Shopify export parsers", () => {
  it("handles quoted commas and BOMs", () => { expect(records("﻿a,b\n\"x, y\",2\n")).toEqual([{ a: "x, y", b: "2" }]); });
  it("products: variant keys, SKUs, stock never negative, image-only rows skipped", () => {
    const p = productsFromCsv(PRODUCTS);
    expect(p.map((x: { variant: string }) => x.variant)).toEqual(["M", "L", "Default"]);
    expect(p[0]).toMatchObject({ handle: "white-thobe", sku: "THB-W-M", stock: 12 });
    expect(p[1].stock).toBe(0);
    expect(p[2]).toMatchObject({ handle: "plain-kufi", sku: null, stock: null });
  });
  it("customers: dedupes by lower-cased email, drops bad rows, keeps no address, reports consent as recorded", () => {
    const c = customersFromCsv(CUSTOMERS);
    expect(c.map((x: { email: string }) => x.email)).toEqual(["buyer@example.invalid", "nomarketing@example.invalid"]);
    expect(c[0]).toMatchObject({ acceptsMarketing: true, totalSpentPence: 12050, ordersCount: 3 });
    expect(c[1].acceptsMarketing).toBe(false);
    expect(JSON.stringify(c)).not.toMatch(/Private Street/);
  });
  it("orders: folds line items, drops names and addresses, skips rows with no valid date", () => {
    const o = ordersFromCsv(ORDERS);
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ source_order: "#1001", total_pence: 5394, shipping_pence: 395 });
    expect(o[0].items).toHaveLength(2);
    expect(JSON.stringify(o)).not.toMatch(/Test Buyer|Private Street/);
  });
});
