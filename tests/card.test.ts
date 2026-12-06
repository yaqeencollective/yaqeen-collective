import { describe, expect, it } from "vitest";
import { sortCards, type CardProduct } from "@/lib/card";

const c = (id: string, title: string, price: number): CardProduct => ({ id, handle: id, title, type: "T", price, priceLabel: `£${price}`, available: true, state: "in_stock", stateLabel: "In stock", quick: null });

describe("sortCards", () => {
  const list = [c("a", "Zed", 20), c("b", "Alpha", 30), c("c", "Mid", 10)];
  it("keeps catalogue order for featured and never mutates the input", () => {
    expect(sortCards(list, "featured").map((x) => x.id)).toEqual(["a", "b", "c"]);
    sortCards(list, "price-asc");
    expect(list.map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
  it("sorts by price and name", () => {
    expect(sortCards(list, "price-asc").map((x) => x.id)).toEqual(["c", "a", "b"]);
    expect(sortCards(list, "price-desc").map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(sortCards(list, "name").map((x) => x.id)).toEqual(["b", "c", "a"]);
  });
});
