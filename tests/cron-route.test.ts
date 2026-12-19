import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createServerClient: () => { throw new Error("database must not be touched"); } }));
import { GET } from "../src/app/api/cron/agents/route";

const req = (auth?: string) => new Request("https://x.example/api/cron/agents", { headers: auth ? { authorization: auth } : {} });
const SECRET = "0".repeat(8) + "abcdef0123456789abcdef0123456789abcdef0123456789abcd";

describe("scheduler endpoint security (unit, no database)", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("is closed when CRON_SECRET is not set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const r = await GET(req("Bearer anything"));
    expect(r.status).toBe(503);
  });
  it("rejects a missing, wrong or malformed credential without touching the database", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    for (const h of [undefined, "", "Bearer wrong", `Basic ${SECRET}`, SECRET, `Bearer ${SECRET}x`, `bearer ${SECRET}`]) {
      const r = await GET(req(h));
      expect(r.status).toBe(401);
      expect(JSON.stringify(await r.json())).not.toContain(SECRET);
    }
  });
  it("a correct credential on a preview deployment does nothing", async () => {
    vi.stubEnv("CRON_SECRET", SECRET); vi.stubEnv("VERCEL_ENV", "preview");
    const r = await GET(req(`Bearer ${SECRET}`));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ skipped: "preview" });
  });
  it("on production a correct credential proceeds as far as the database (503 when it is not configured)", async () => {
    vi.stubEnv("CRON_SECRET", SECRET); vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", ""); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect((await GET(req(`Bearer ${SECRET}`))).status).toBe(503);
  });
});
