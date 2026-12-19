import { describe, expect, it } from "vitest";
import { handleStripeEvent } from "../src/lib/stripe-events";

// A tiny in-memory database: only what creditCreator and the webhook claim/commit path touch.
function fakeDb(opts: { creators?: { code: string; status: string }[]; touches?: { order_id: string }[]; failTouches?: boolean }) {
  const inserted: Record<string, unknown>[] = [];
  const table = (t: string) => {
    let rows: Record<string, unknown>[] = t === "creators" ? (opts.creators ?? []) : t === "attribution_touches" ? (opts.touches ?? []) : [];
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (k: string, v: unknown) => { rows = rows.filter((r) => r[k] === v); return q; },
      limit: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      insert: (row: Record<string, unknown>) => { if (opts.failTouches) return Promise.reject(new Error("no table")); inserted.push(row); return Promise.resolve({ error: null }); },
    };
    return q;
  };
  return {
    inserted,
    db: {
      from: table,
      rpc: (fn: string) => Promise.resolve(fn === "claim_webhook_event" ? { data: "new", error: null } : fn === "commit_checkout" ? { data: { ok: true, order_id: "o1", order_number: 1001, created: true }, error: null } : { data: null, error: null }),
    },
  };
}
const paid = (meta: Record<string, string>) => ({ id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_1", payment_status: "paid", metadata: { hold_ref: "h1", ...meta } } } });

describe("creator credit in the payment webhook", () => {
  it("credits an agreed creator once for the order", async () => {
    const f = fakeDb({ creators: [{ code: "amina_k", status: "active" }] });
    const r = await handleStripeEvent(paid({ creator_code: "amina_k" }) as never, { db: f.db as never });
    expect(r).toMatchObject({ handled: true, action: "committed" });
    expect(f.inserted).toHaveLength(1);
    expect(f.inserted[0]).toMatchObject({ creator_code: "amina_k", order_id: "o1", source: "creator" });
    expect(String(f.inserted[0].session_hash)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("ignores unknown, unagreed or malformed codes", async () => {
    for (const [creators, code] of [[[], "ghost"], [[{ code: "p", status: "prospect" }], "p"], [[], "BAD CODE"]] as const) {
      const f = fakeDb({ creators: [...creators] });
      expect(await handleStripeEvent(paid({ creator_code: code }) as never, { db: f.db as never })).toMatchObject({ handled: true, action: "committed" });
      expect(f.inserted).toHaveLength(0);
    }
  });
  it("does not credit twice when the order was already credited", async () => {
    const f = fakeDb({ creators: [{ code: "amina_k", status: "active" }], touches: [{ order_id: "o1" }] });
    await handleStripeEvent(paid({ creator_code: "amina_k" }) as never, { db: f.db as never });
    expect(f.inserted).toHaveLength(0);
  });
  it("never fails the webhook if crediting breaks", async () => {
    const f = fakeDb({ creators: [{ code: "amina_k", status: "active" }], failTouches: true });
    expect(await handleStripeEvent(paid({ creator_code: "amina_k" }) as never, { db: f.db as never })).toMatchObject({ handled: true, action: "committed" });
  });
});
