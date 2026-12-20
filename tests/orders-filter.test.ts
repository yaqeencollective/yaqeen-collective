import { describe, expect, it } from "vitest";
import { LIVE_ORDERS_FILTER, isTestOrder } from "@/lib/orders-filter";
import { readFileSync } from "node:fs";

describe("test orders are excluded from commercial reporting", () => {
  it("recognises Stripe test-mode orders by the session prefix, keeps live and manual orders", () => {
    expect(isTestOrder({ stripe_session_id: "cs_test_b0je8" })).toBe(true);
    expect(isTestOrder({ stripe_session_id: "cs_live_a1b2" })).toBe(false);
    expect(isTestOrder({ stripe_session_id: null })).toBe(false);
    expect(isTestOrder({})).toBe(false);
  });
  it("uses a PostgREST filter that keeps manual orders (null session id)", () => {
    expect(LIVE_ORDERS_FILTER).toBe("stripe_session_id.is.null,stripe_session_id.not.like.cs_test_*");
  });
  it("is applied to every reporting query", () => {
    for (const f of ["src/lib/finance/data.ts", "src/lib/vat-data.ts", "src/app/api/admin/overview/route.ts", "src/app/api/admin/attribution/route.ts", "src/app/api/admin/growth/route.ts", "src/lib/acquisition/ledger.ts", "src/lib/agents/data.ts", "src/app/api/admin/agents/route.ts"]) {
      expect(readFileSync(f, "utf8"), f).toContain("LIVE_ORDERS_FILTER");
    }
  });
});
