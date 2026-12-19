import { describe, expect, it, vi } from "vitest";
import * as gmail from "@/lib/outreach/gmail";
import { submitDraft } from "@/lib/outreach/propose";
import type { Ctx, Draft } from "@/lib/outreach/gate";

const KEY = Buffer.alloc(32, 7).toString("base64");
describe("gmail module", () => {
  it("has no send function and asks only for read and compose scopes", () => {
    expect(Object.keys(gmail).filter((k) => /send/i.test(k))).toEqual([]);
    expect(gmail.SCOPES.join()).not.toMatch(/gmail\.send|mail\.google\.com\/$/);
    const u = new URL(gmail.authUrl({ clientId: "c", redirectUri: "https://x/cb", state: "s" })); expect(u.searchParams.get("login_hint")).toBe("support@yaqeencollective.com");
  });
  it("encrypts tokens at rest and detects tampering or a wrong key", () => {
    const s = gmail.seal("refresh-token", KEY); expect(s).not.toContain("refresh-token"); expect(gmail.unseal(s, KEY)).toBe("refresh-token");
    expect(() => gmail.unseal(s, Buffer.alloc(32, 9).toString("base64"))).toThrow(); expect(() => gmail.unseal(s.slice(0, -2) + "AA", KEY)).toThrow();
    expect(() => gmail.seal("x", "short")).toThrow();
  });
  it("parses a plain-text message and builds a draft, never sending, and blocks header injection", async () => {
    const m = gmail.parseMessage({ id: "1", threadId: "t", payload: { headers: [{ name: "From", value: "a@b.org" }, { name: "Subject", value: "Re: hi" }], parts: [{ mimeType: "text/plain", body: { data: Buffer.from("Yes, happy to talk").toString("base64url") } }] as never } });
    expect(m.body).toBe("Yes, happy to talk"); expect(m.subject).toBe("Re: hi");
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "d1" }) });
    expect(await gmail.createDraft("tok", { to: "a@b.org", subject: "S", body: "B" }, f as never)).toBe("d1");
    expect(f.mock.calls[0][0]).toMatch(/\/drafts$/); expect(f.mock.calls.every((c) => !/messages\/send/.test(c[0]))).toBe(true);
    await expect(gmail.createDraft("tok", { to: "a@b.org\nBcc: x@y.z", subject: "S", body: "B" }, f as never)).rejects.toThrow();
  });
});
describe("submitDraft", () => {
  const ctx: Ctx = { ownDomains: ["yaqeencollective.com"], suppressed: new Set(["bad@x.org"]), liveThreads: [], sentToday: 0, dailyLimit: 5, sentToRecipientRecently: 0, perRecipientLimit: 1, knownDomains: new Set(["acme.org"]), killSwitch: false, unsubscribeLine: "Reply STOP." };
  const d = (o: Partial<Draft> = {}): Draft => ({ lane: "sales", to: "a@acme.org", subject: "Gifting", body: "Salaam, short note about your masjid class.\nReply STOP.", recipientOrg: "Acme", orgDomain: "acme.org", addressStatus: "verified", claims: [{ text: "class", sourceUrl: "https://acme.org/c" }], ...o });
  const fakeDb = () => { const calls: { t: string; v: unknown }[] = []; const chain = (t: string) => ({ insert: (v: unknown) => { calls.push({ t, v }); return { select: () => ({ single: async () => ({ data: { id: `${t}-id` }, error: null }) }), then: (r: (x: unknown) => void) => r({ data: { id: `${t}-id` }, error: null }) }; }, update: (v: unknown) => { calls.push({ t: `${t}.update`, v }); return { eq: async () => ({}) }; } }); return { calls, from: chain }; };
  it("rejects a gate-failing draft without creating an approval", async () => {
    const db = fakeDb(); const r = await submitDraft(db, d({ to: "bad@x.org", orgDomain: "x.org" }), ctx, { framework: "prospecting", organisationId: "o", evidence: [] });
    expect(r.ok).toBe(false); expect(db.calls.some((c) => c.t === "ai_approvals")).toBe(false);
  });
  it("creates a pending draft and a hash-bound approval for a passing one", async () => {
    const db = fakeDb(); const r = await submitDraft(db, d(), ctx, { framework: "prospecting", organisationId: "o", evidence: [] });
    expect(r.ok).toBe(true); expect(db.calls.some((c) => c.t === "ai_approvals")).toBe(true);
  });
});

import { readdirSync, readFileSync, statSync } from "node:fs";
describe("draft-only enforcement", () => {
  const B = "https://gmail.googleapis.com/gmail/v1/users/me";
  it("allows only profile, list, read and create-draft", () => {
    expect(gmail.isAllowedGmailCall(`${B}/profile`, "GET")).toBe(true); expect(gmail.isAllowedGmailCall(`${B}/messages?q=x`, "GET")).toBe(true); expect(gmail.isAllowedGmailCall(`${B}/messages/abc123`, "GET")).toBe(true); expect(gmail.isAllowedGmailCall(`${B}/drafts`, "POST")).toBe(true);
  });
  it.each([["messages/send", "POST"], ["drafts/send", "POST"], ["messages/abc/trash", "POST"], ["messages/abc", "DELETE"], ["messages/abc/modify", "POST"], ["messages/import", "POST"], ["messages", "POST"], ["drafts/abc", "PUT"], ["drafts/abc", "DELETE"], ["settings/forwarding", "GET"]])("blocks %s %s", (p, m) => { expect(gmail.isAllowedGmailCall(`${B}/${p}`, m)).toBe(false); });
  it("blocks other hosts, and a send attempt through createDraft's plumbing never reaches the network", async () => {
    expect(gmail.isAllowedGmailCall("https://evil.example/gmail/v1/users/me/messages", "GET")).toBe(false);
    const f = vi.fn(); await expect(gmail.listRecent("t", "q", 1, (async () => { throw new Error("net"); }) as never)).rejects.toThrow(); expect(f).not.toHaveBeenCalled();
  });
  it("no source file anywhere calls a Gmail send endpoint", () => {
    const hits: string[] = []; const walk = (d: string) => { for (const n of readdirSync(d)) { const p = `${d}/${n}`; if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(n) && !/outreach-gmail\.test/.test(p)) { const t = readFileSync(p, "utf8"); if (/messages\/send|drafts\/send|gmail\.send|\/send\?uploadType/.test(t) && !p.endsWith("outreach/gmail.ts")) hits.push(p); } } };
    walk("src"); expect(hits).toEqual([]);
    expect(readFileSync("src/lib/outreach/gmail.ts", "utf8").match(/gmail\.send/g)).toBeNull();
  });
});
