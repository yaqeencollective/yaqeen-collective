import { describe, expect, it } from "vitest";
import { bagReducer, type BagItem } from "@/context/bag-context";

const item = (id: string): Omit<BagItem, "quantity"> => ({
  variantId: id, productHandle: "h", productTitle: "T", price: { amount: "10.00", currencyCode: "GBP" },
});
const empty = { items: [] as BagItem[], isOpen: false };

describe("bag reducer", () => {
  it("adding opens the bag; hydrating never does", () => {
    expect(bagReducer(empty, { type: "ADD", item: item("a") }).isOpen).toBe(true);
    expect(bagReducer(empty, { type: "HYDRATE", items: [{ ...item("a"), quantity: 1 }] }).isOpen).toBe(false);
  });
  it("merges the same variant and caps at 10", () => {
    let s = bagReducer(empty, { type: "ADD", item: { ...item("a"), quantity: 8 } });
    s = bagReducer(s, { type: "ADD", item: { ...item("a"), quantity: 8 } });
    expect(s.items).toHaveLength(1);
    expect(s.items[0].quantity).toBe(10);
  });
  it("removes a line when quantity reaches zero", () => {
    let s = bagReducer(empty, { type: "ADD", item: item("a") });
    s = bagReducer(s, { type: "UPDATE_QTY", variantId: "a", quantity: 0 });
    expect(s.items).toHaveLength(0);
  });
  it("clear keeps the open state", () => {
    const s = bagReducer({ items: [{ ...item("a"), quantity: 2 }], isOpen: true }, { type: "CLEAR" });
    expect(s).toEqual({ items: [], isOpen: true });
  });
});
