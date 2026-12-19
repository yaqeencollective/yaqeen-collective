import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { deliver, emailConfigured, waitlistConfirmation } from "@/lib/email";
import { RANGES, rangeOfType } from "@/lib/ranges";

/** A recording fake of the slice of the Supabase client the route uses. */
const calls: { table: string; op: string; row: unknown }[] = [];
let existing = new Set<string>();
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: () => ({
    from: (table: string) => {
      const q = {
        upsert: (row: Record<string, unknown>) => {
          const key = `${row.email}|${row.dedupe_key}`;
          const dup = table === "waitlist_entries" && existing.has(key);
          if (table === "waitlist_entries") existing.add(key);
          calls.push({ table, op: "upsert", row });
          const res = { data: dup ? [] : [{ id: "w1" }], error: null };
          return { select: () => Object.assign(Promise.resolve(res), { maybeSingle: () => Promise.resolve({ data: { id: "s1" }, error: null }) }) };
        },
        insert: (row: unknown) => {
          calls.push({ table, op: "insert", row });
          const p = Promise.resolve({ data: null, error: null });
          return Object.assign(p, { select: () => ({ single: () => Promise.resolve({ data: { id: "o1" }, error: null }) }) });
        },
        update: (row: unknown) => { calls.push({ table, op: "update", row }); return { eq: () => Promise.resolve({}) }; },
      };
      return q;
    },
  }),
}));

vi.mock("@/lib/commerce", async () => {
  const { localProvider } = await import("@/lib/commerce/adapters/local");
  return { getProducts: () => localProvider.getProducts() };
});
vi.mock("@/lib/content", async () => {
  const content = (await import("../data/content.json")).default as { config: { newsletter: unknown } };
  return { getConfig: async () => content.config };
});

import { POST } from "@/app/api/waitlist/route";

const req = (body: unknown) => new NextRequest("http://localhost/api/waitlist", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const good = { email: "Playwright-Test@Example.invalid", productHandle: "heavyweight-moroccan-djellaba", colour: "Obsidian Black", size: "L", source: "winter" };

describe("POST /api/waitlist", () => {
  beforeEach(() => {
    calls.length = 0; existing = new Set();
    process.env.COMMERCE_PROVIDER = "supabase"; process.env.SUPABASE_SERVICE_ROLE_KEY = "x"; process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
    delete process.env.RESEND_API_KEY; delete process.env.EMAIL_FROM;
  });

  it("answers 503, honestly, without a database", async () => {
    delete process.env.COMMERCE_PROVIDER;
    const r = await POST(req(good));
    expect(r.status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it("rejects the honeypot, oversize bodies, bad json and bad email", async () => {
    expect((await POST(req({ ...good, website: "spam" }))).status).toBe(400);
    expect((await POST(req("x".repeat(9000)))).status).toBe(413);
    expect((await POST(req("{nope"))).status).toBe(400);
    expect((await POST(req({ ...good, email: "nope" }))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("refuses unplanned colours, live products and unknown handles", async () => {
    expect((await POST(req({ ...good, colour: "Neon" }))).status).toBe(400);
    expect((await POST(req({ ...good, productHandle: "masri-banded-kufi-white" }))).status).toBe(400);
    expect((await POST(req({ ...good, productHandle: "nope" }))).status).toBe(400);
  });

  it("stores a lowercase row, resolved title, no consent by default, and queues a skipped email", async () => {
    const r = await POST(req(good));
    expect(r.status).toBe(200);
    const row = calls.find((c) => c.table === "waitlist_entries")!.row as Record<string, unknown>;
    expect(row).toMatchObject({ email: "playwright-test@example.invalid", kind: "product", colour: "Obsidian Black", size: "L", consent: false, consent_text: null });
    expect(calls.some((c) => c.table === "subscribers")).toBe(false);
    const out = calls.find((c) => c.table === "email_outbox" && c.op === "insert")!;
    expect((out.row as { status: string }).status).toBe("queued");
    expect(calls.find((c) => c.table === "email_outbox" && c.op === "update")!.row).toMatchObject({ status: "skipped" });
  });

  it("records marketing consent only when ticked, with the wording shown", async () => {
    await POST(req({ ...good, consent: true }));
    const row = calls.find((c) => c.table === "waitlist_entries")!.row as Record<string, unknown>;
    expect(row.consent).toBe(true);
    expect(String(row.consent_text)).toMatch(/unsubscribe/i);
    expect(calls.some((c) => c.table === "consent_events")).toBe(true);
    await POST(req({ ...good, email: "b@example.invalid", consent: "true" }));
    const second = calls.filter((c) => c.table === "waitlist_entries")[1].row as Record<string, unknown>;
    expect(second.consent).toBe(false);
  });

  it("answers identically for a repeat and does not send or log twice", async () => {
    const a = await POST(req(good)); const n = calls.length;
    const b = await POST(req(good));
    expect(a.status).toBe(200); expect(b.status).toBe(200);
    expect(await b.json()).toEqual(await a.json());
    expect(calls.slice(n).filter((c) => c.table === "email_outbox" || c.table === "customer_events")).toHaveLength(0);
  });

  it("rejects a gift selection that names unknown variants", async () => {
    const r = await POST(req({ email: "g@example.invalid", source: "gifts", gift: { boxId: "medium", items: [{ variantId: "nope", quantity: 1 }], message: "x" } }));
    expect(r.status).toBe(400);
  });
});

describe("email adapter", () => {
  const rec = { kind: "product" as const, email: "a@example.invalid", productTitle: "Heavyweight Moroccan Djellaba", colour: "Obsidian Black", size: "L", gift: null };
  const fakeDb = (log: unknown[]) => ({ from: () => ({ insert: (r: unknown) => { log.push(r); return { select: () => ({ single: () => Promise.resolve({ data: { id: "o1" }, error: null }) }) }; }, update: (r: unknown) => { log.push(r); return { eq: () => Promise.resolve({}) }; } }) });

  it("confirmation says no payment, nothing reserved, and names the choice", () => {
    const m = waitlistConfirmation(rec);
    expect(m.text).toMatch(/No payment has been taken/);
    expect(m.text).toMatch(/Obsidian Black/);
    expect(m.text + m.subject).not.toMatch(/—|–/);
  });
  it("is skipped without provider config and never calls fetch", async () => {
    const fetchImpl = vi.fn(); const log: unknown[] = [];
    const r = await deliver(fakeDb(log) as never, "t", waitlistConfirmation(rec), { env: {}, fetchImpl: fetchImpl as never });
    expect(r).toMatchObject({ sent: false, status: "skipped" });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(emailConfigured({})).toBe(false);
  });
  it("sends through the provider when configured and records the outcome", async () => {
    const log: unknown[] = [];
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: "re_1" }) });
    const r = await deliver(fakeDb(log) as never, "t", waitlistConfirmation(rec), { env: { RESEND_API_KEY: "k", EMAIL_FROM: "Yaqeen <hello@example.invalid>" }, fetchImpl: fetchImpl as never });
    expect(r).toMatchObject({ sent: true, providerId: "re_1" });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toMatchObject({ to: ["a@example.invalid"] });
    expect(log).toContainEqual(expect.objectContaining({ status: "sent", provider_id: "re_1" }));
  });
  it("reports a provider failure without throwing", async () => {
    const r = await deliver(fakeDb([]) as never, "t", waitlistConfirmation(rec), { env: { RESEND_API_KEY: "k", EMAIL_FROM: "f" }, fetchImpl: (async () => ({ ok: false, status: 500, json: async () => ({}) })) as never });
    expect(r).toMatchObject({ sent: false, status: "failed" });
    const r2 = await deliver(fakeDb([]) as never, "t", waitlistConfirmation(rec), { env: { RESEND_API_KEY: "k", EMAIL_FROM: "f" }, fetchImpl: (async () => { throw new Error("down"); }) as never });
    expect(r2.status).toBe("failed");
  });
});

describe("ranges", () => {
  it("maps types to the four ranges using the owner's wording", () => {
    expect(rangeOfType("Djellaba")?.title).toBe("Yaqeen Clothing");
    expect(rangeOfType("Thobe")?.handle).toBe("yaqeen-clothing");
    expect(rangeOfType("Quran")?.title).toBe("Yaqeen Essentials");
    expect(rangeOfType("Shemagh")?.title).toBe("Yaqeen Heritage");
    expect(rangeOfType("Kufi")?.title).toBe("Yaqeen Heritage");
    expect(RANGES.map((r) => r.title)).toEqual(["Yaqeen Clothing", "Yaqeen Essentials", "Yaqeen Heritage", "Yaqeen Gifting"]);
    expect(RANGES.find((r) => r.handle === "yaqeen-gifting")!.href).toBe("/gifts");
  });
});

import { localProvider } from "@/lib/commerce/adapters/local";
import { toCard } from "@/lib/card";
import { completeTheLook, suggestForBag } from "@/lib/look";
import { isUpcomingProduct } from "@/lib/availability";

describe("upcoming products never leak into merchandising", () => {
  it("are absent from look suggestions and bag suggestions, and have no one-tap add", async () => {
    const all = await localProvider.getProducts();
    const upcoming = new Set(all.filter(isUpcomingProduct).map((p) => p.handle));
    expect(upcoming.size).toBeGreaterThanOrEqual(3);
    const cards = all.map(toCard);
    for (const c of cards.filter((c) => upcoming.has(c.handle))) { expect(c.quick).toBeNull(); expect(c.available).toBe(false); }
    for (const c of cards.filter((c) => !upcoming.has(c.handle))) {
      expect(completeTheLook(c, cards, { bestsellers: [] }).every((l) => !upcoming.has(l.handle))).toBe(true);
    }
    for (const c of cards.filter((c) => !upcoming.has(c.handle))) {
      const s = suggestForBag([c.handle], cards);
      if (s) expect(upcoming.has(s.handle)).toBe(false);
    }
  });
});
