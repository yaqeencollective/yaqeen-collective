import { describe, expect, it } from "vitest";
import { auditEnv, stripeMode } from "../scripts/lib/env-check.mjs";

const base = { NEXT_PUBLIC_SITE_URL: "https://yaqeencollective.com", NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", COMMERCE_PROVIDER: "supabase" };
const errors = (r: { problems: { level: string; message: string }[] }) => r.problems.filter((p) => p.level === "error").map((p) => p.message);

describe("environment audit", () => {
  it("classifies Stripe key modes without exposing them", () => {
    expect(stripeMode("sk_test_abc")).toBe("test");
    expect(stripeMode("pk_live_abc")).toBe("live");
    expect(stripeMode("")).toBe("none");
  });
  it("never returns a value, only presence, mode and the Supabase host", () => {
    const r = auditEnv({ ...base, STRIPE_SECRET_KEY: "sk_test_SECRETVALUE" }, "preview");
    expect(JSON.stringify(r)).not.toMatch(/SECRETVALUE|service|anon"/);
    expect((r.rows.find((x) => x.name === "NEXT_PUBLIC_SUPABASE_URL") as { host?: string } | undefined)?.host).toBe("abc.supabase.co");
  });
  it("refuses live payment keys outside production", () => {
    expect(errors(auditEnv({ ...base, STRIPE_SECRET_KEY: "sk_live_x" }, "preview")).join()).toMatch(/LIVE Stripe key/);
    expect(errors(auditEnv({ ...base, STRIPE_SECRET_KEY: "sk_live_x" }, "development")).join()).toMatch(/LIVE Stripe key/);
  });
  it("flags secrets exposed through NEXT_PUBLIC_", () => {
    expect(errors(auditEnv({ ...base, NEXT_PUBLIC_STRIPE_WEBHOOK_SECRET: "x" }, "preview")).join()).toMatch(/exposed to the browser/);
  });
  it("flags mixed test/live keys, a missing webhook secret and test-only variables in production", () => {
    expect(errors(auditEnv({ ...base, STRIPE_SECRET_KEY: "sk_live_x", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_x" }, "production")).join()).toMatch(/different modes/);
    const r = auditEnv({ ...base, STRIPE_SECRET_KEY: "sk_test_x", COMMERCE_FIXTURE: "/tmp/x", E2E_BYPASS_TOKEN: "t" }, "production");
    expect(r.problems.map((p: { message: string }) => p.message).join()).toMatch(/without STRIPE_WEBHOOK_SECRET/);
    expect(errors(r).join()).toMatch(/COMMERCE_FIXTURE is a test-only/);
    expect(errors(r).join()).toMatch(/E2E_BYPASS_TOKEN is a test-only/);
  });
  it("requires the production set and rejects a service key equal to the anon key", () => {
    expect(errors(auditEnv({}, "production")).length).toBeGreaterThan(5);
    expect(errors(auditEnv({ ...base, SUPABASE_SERVICE_ROLE_KEY: "anon" }, "preview")).join()).toMatch(/equals the anon key/);
  });
});
