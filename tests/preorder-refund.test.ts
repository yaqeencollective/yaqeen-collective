import { describe, expect, it } from "vitest";
import { handleStripeEvent, type StripeDb } from "../src/lib/stripe-events";

function mockDb() {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const table = (rows: Record<string, unknown>) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows }) }) }) });
  const db: StripeDb = {
    rpc: async (fn, args) => { calls.push({ fn, args }); return fn === "claim_webhook_event" ? ({ data: "new", error: null } as never) : ({ data: null, error: null } as never); },
    from: (t: string) => (t === "orders" ? table({ stripe_session_id: "cs_test_1" }) : table({ ref: "hold-ref-12345" })),
  };
  return { db, calls };
}
const ev = (amount: number, refunded: number) => ({ id: "evt_1", type: "charge.refunded", data: { object: { payment_intent: "pi_1", amount, amount_refunded: refunded } } });

describe("refund of a paid pre-order", () => {
  it("full refund releases the pre-order capacity for that checkout", async () => {
    const { db, calls } = mockDb();
    const r = await handleStripeEvent(ev(4499, 4499), { db });
    expect(r.action).toBe("refunded");
    expect(calls.find((c) => c.fn === "preorder_release")?.args).toEqual({ p_ref: "hold-ref-12345" });
  });
  it("partial refund keeps the capacity", async () => {
    const { db, calls } = mockDb();
    await handleStripeEvent(ev(4499, 1000), { db });
    expect(calls.some((c) => c.fn === "preorder_release")).toBe(false);
    expect(calls.some((c) => c.fn === "record_refund")).toBe(true);
  });
});
