import { describe, expect, it, vi } from "vitest";
import * as gmail from "@/lib/outreach/gmail";
import { contactQueries } from "@/lib/outreach/sync";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const rl = () => json(403, { error: { code: 403, message: "User-rate limit exceeded. Retry after 2026-12-20T18:00:00Z", errors: [{ reason: "userRateLimitExceeded" }] } });
const msg = (id: string) => ({ id, threadId: "t" + id, payload: { headers: [{ name: "From", value: "a@b.example" }, { name: "To", value: "support@yaqeencollective.com" }, { name: "Subject", value: "s" }, { name: "Date", value: "Sat, 20 Dec 2026 17:58:03 +0000" }], body: { data: Buffer.from("hello").toString("base64url") } } });
const sleep = async () => {};

describe("Google's reason is reported", () => {
  it("a permission 403 is not retried and names the reason", async () => {
    const f = vi.fn(async () => json(403, { error: { message: "Request had insufficient authentication scopes.", errors: [{ reason: "insufficientPermissions" }] } }));
    await expect(gmail.listRecent("t", "q", 5, f as never, { sleep })).rejects.toThrow(/Gmail list failed \(403, insufficientPermissions\): Request had insufficient authentication scopes\./);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("the error text never contains the access token", async () => {
    const f = vi.fn(async () => json(403, { error: { message: "nope", errors: [{ reason: "forbidden" }] } }));
    await gmail.listRecent("SECRET-TOKEN-123", "q", 5, f as never, { sleep }).catch((e: Error) => expect(e.message).not.toContain("SECRET-TOKEN-123"));
  });
});

describe("rate limits are retried politely, never hammered", () => {
  it("retries a rate-limited list twice and then succeeds", async () => {
    let n = 0; const f = vi.fn(async (u: string) => (u.includes("/messages?") ? (++n < 3 ? rl() : json(200, { messages: [] })) : json(200, {})));
    await expect(gmail.listRecent("t", "q", 5, f as never, { sleep })).resolves.toEqual([]); expect(n).toBe(3);
  });
  it("gives up after two retries with the reason in the message", async () => {
    const f = vi.fn(async () => rl());
    await expect(gmail.listRecent("t", "q", 5, f as never, { sleep })).rejects.toThrow(/403, userRateLimitExceeded/); expect(f).toHaveBeenCalledTimes(3);
  });
});

describe("already-recorded messages are not read again, and unreadable ones are counted", () => {
  it("skips known ids and counts a message that cannot be read", async () => {
    const stats = { failed: 0 };
    const f = vi.fn(async (u: string) => (u.includes("/messages?") ? json(200, { messages: [{ id: "known" }, { id: "new1" }, { id: "bad" }] }) : u.endsWith("/new1?format=full") ? json(200, msg("new1")) : json(404, { error: { message: "gone" } })));
    const out = await gmail.listRecent("t", "q", 5, f as never, { skip: new Set(["known"]), stats, sleep });
    expect(out.map((m) => m.id)).toEqual(["new1"]); expect(stats.failed).toBe(1);
    expect(f.mock.calls.some((c) => String(c[0]).includes("/known"))).toBe(false);
  });
});

describe("the query asks only for CRM contacts", () => {
  it("builds from/to filters, de-duplicates, drops junk, and chunks", () => {
    const q = contactQueries(["A@x.example", "a@x.example", "bad address", "b@y.example"]);
    expect(q).toEqual(["newer_than:14d -in:spam -in:trash (from:a@x.example OR to:a@x.example OR from:b@y.example OR to:b@y.example)"]);
    expect(contactQueries([])).toEqual([]);
    expect(contactQueries(Array.from({ length: 25 }, (_, i) => `u${i}@z.example`)).length).toBe(3);
  });
  it("the sync route is throttled and calls the read-only list with the skip set", async () => {
    const { readFileSync } = await import("node:fs"); const r = readFileSync("src/app/api/admin/outreach/gmail/route.ts", "utf8");
    expect(r).toContain('allowRequest(req, "gmail_sync"'); expect(r).toContain("skip: known"); expect(r).not.toContain('"newer_than:14d -in:spam -in:trash", 50');
  });
});
