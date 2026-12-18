import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GET } from "@/app/api/health/route";

describe("liveness probe", () => {
  it("answers ok, uncached, with nothing else", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true });
  });
  it("never touches the database, so it cannot act as a keep-alive", () => {
    const src = readFileSync("src/app/api/health/route.ts", "utf8");
    expect(src).not.toMatch(/supabase|createServerClient|fetch\(/);
  });
});
