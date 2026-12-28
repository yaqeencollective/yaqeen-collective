import { describe, expect, it } from "vitest";
import { orderConfirmation } from "../src/lib/email-templates";
import { orderMailData } from "../src/lib/stripe-events";

const base = { order_number: 7, customer_name: "Aisha Khan", total_pence: 4499, shipping_pence: 0, discount_pence: 0 };
const line = { name: "Moroccan Hooded Djellaba", description: "Obsidian Black / M", quantity: 1, unitPence: 4499 };
describe("pre-order confirmation email", () => {
  it("says the garment is not dispatched yet and carries the delivery note", () => {
    const m = orderConfirmation(orderMailData({ ...base, items: { lines: [line], preorder: { note: "Pre-order. Estimated delivery from 1 March 2027." } } as never }));
    expect(m.text).toMatch(/pre-order is confirmed/); expect(m.text).toMatch(/not been made or dispatched/); expect(m.text).toMatch(/1 March 2027/); expect(m.subject).toMatch(/#7/);
  });
  it("leaves ordinary orders unchanged", () => {
    const m = orderConfirmation(orderMailData({ ...base, items: { lines: [line] } as never }));
    expect(m.text).toMatch(/your order is confirmed/); expect(m.text).not.toMatch(/pre-order/i);
  });
});

describe("pre-order subject", () => {
  it("says pre-order in the subject", () => {
    const m = orderConfirmation(orderMailData({ order_number: 9, customer_name: "A", total_pence: 4499, shipping_pence: 0, discount_pence: 0, items: { lines: [{ name: "X", quantity: 1, unitPence: 4499 }], preorder: { note: "n" } } as never }));
    expect(m.subject).toMatch(/pre-order #9/);
  });
});
