import { afterEach, describe, expect, it, vi } from "vitest";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";

describe("customer data collection switch", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("is off unless exactly 'on'", () => {
    for (const v of ["", "true", "1", "ON", "yes"]) { vi.stubEnv("COLLECT_CUSTOMER_DATA", v); expect(collectingCustomerData()).toBe(false); }
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "on"); expect(collectingCustomerData()).toBe(true);
  });
  it("closes every public route that stores personal data and checkout, and names the support email", async () => {
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "");
    expect(DATA_CLOSED_MESSAGE).toContain("support@yaqeencollective.com");
    for (const r of ["contact", "enquiry", "subscribe", "waitlist", "interest", "checkout", "gift/claim"]) {
      const { POST } = await import(`../src/app/api/${r}/route`);
      const res = await POST(new Request("http://x/api", { method: "POST", body: "{}" }) as never);
      expect(res.status, r).toBe(503);
      expect((await res.json()).error, r).toBe(DATA_CLOSED_MESSAGE);
    }
  });
});
