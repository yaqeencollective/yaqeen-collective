import { describe, expect, it } from "vitest";
import { approvalBlockers, cleanInterests, cleanName, cleanTopics, drawWinner, giveawayIsOpen, newEntryReference, parseCommunityConfig } from "../src/lib/community";
import { parseCommunityExtras } from "../src/lib/subscribe-input";
import { renderEmail } from "../src/lib/campaign-emails";
import { parseSubscribe } from "../src/lib/newsletter";

const CH = "https://whatsapp.com/channel/0029VaAbCdEfGhIj";
describe("WhatsApp links", () => {
  it("accepts only official invitation links and never invents one", () => {
    expect(parseCommunityConfig({})).toEqual({ ok: true, value: { whatsappChannelUrl: null, whatsappGroupUrl: null, whatsappFollowers: null, whatsappFollowersAt: null } });
    expect(parseCommunityConfig({ whatsappChannelUrl: CH + "/" })).toMatchObject({ ok: true, value: { whatsappChannelUrl: CH } });
    expect(parseCommunityConfig({ whatsappChannelUrl: "https://evil.example/whatsapp.com/channel/abcdefghijk" }).ok).toBe(false);
    expect(parseCommunityConfig({ whatsappGroupUrl: "https://chat.whatsapp.com/ABCDEFGHIJKLMN" }).ok).toBe(true);
    expect(parseCommunityConfig({ whatsappGroupUrl: "http://chat.whatsapp.com/ABCDEFGHIJKLMN" }).ok).toBe(false);
  });
});
describe("member details", () => {
  it("keeps only known interests and topics, and safe names", () => {
    expect(cleanInterests(["djellaba", "x", "djellaba", 3])).toEqual(["djellaba"]);
    expect(cleanTopics({ offers: true, giveaways: "yes" })).toEqual({ collections: false, offers: true, giveaways: false, restocks: false, behind_the_scenes: false });
    expect(cleanName("  Aisha  ")).toBe("Aisha"); expect(cleanName("<b>x</b>")).toBeNull(); expect(cleanName("")).toBeNull();
    expect(parseCommunityExtras({ firstName: null, interests: ["kufi"], utm: { utm_source: "instagram", utm_x: "no" } })).toMatchObject({ firstName: null, interests: ["kufi"], utm: { utm_source: "instagram" } });
  });
  it("accepts the new community sources", () => { expect(parseSubscribe({ email: "a@b.co", consent: true, source: "qr" })).toMatchObject({ ok: true, input: { source: "qr" } }); });
});
describe("community confirmation email", () => {
  it("asks for one tap, shows WhatsApp only when configured, and works without a first name", () => {
    const base = { unsubscribeUrl: "https://x.test/u", link: "https://x.test/c" };
    const a = renderEmail("community_confirmation", { ...base, firstName: null }); expect(a.ok).toBe(true);
    if (a.ok) { expect(a.subject).toMatch(/Confirm your place/); expect(a.text).toMatch(/Assalamu alaykum,\n/); expect(a.text).not.toMatch(/WhatsApp/); expect(a.text).toContain("https://x.test/c"); }
    const b = renderEmail("community_confirmation", { ...base, firstName: "Aisha", whatsappUrl: CH }); if (b.ok) expect(b.text).toMatch(/WhatsApp Channel/);
  });
});
describe("giveaway rules", () => {
  const g = { prize: "Black djellaba, size L", prize_confirmed: true, terms: "x".repeat(300), opens_at: "2027-01-01T00:00:00Z", closes_at: "2027-01-10T00:00:00Z" };
  it("cannot be approved without a confirmed prize, full terms and valid dates", () => {
    expect(approvalBlockers(g)).toEqual([]);
    expect(approvalBlockers({ ...g, prize: "", prize_confirmed: false }).length).toBe(2);
    expect(approvalBlockers({ ...g, terms: "short" })).toContain("Add the full terms and conditions.");
    expect(approvalBlockers({ ...g, closes_at: "2026-12-01T00:00:00Z" })).toContain("The closing date must be after the opening date.");
    expect(approvalBlockers({ ...g, opens_at: null })).toContain("Set the opening and closing dates.");
  });
  it("is open only when approved and inside its dates", () => {
    const a = { ...g, status: "approved", approved_at: "2026-12-30T00:00:00Z" };
    expect(giveawayIsOpen(a, new Date("2027-01-05T00:00:00Z"))).toBe(true);
    expect(giveawayIsOpen(a, new Date("2027-01-11T00:00:00Z"))).toBe(false); expect(giveawayIsOpen(a, new Date("2026-12-31T00:00:00Z"))).toBe(false);
    expect(giveawayIsOpen({ ...a, status: "draft" }, new Date("2027-01-05T00:00:00Z"))).toBe(false); expect(giveawayIsOpen({ ...a, approved_at: null }, new Date("2027-01-05T00:00:00Z"))).toBe(false);
  });
  it("draws uniformly from valid entries and records a reproducible proof", () => {
    expect(drawWinner([])).toBeNull();
    const es = ["c", "a", "b"].map((id) => ({ id })); const r = drawWinner(es, () => 1)!; expect(r.winner.id).toBe("b"); expect(r.proof).toMatch(/randomInt\(3\) = 1/);
    const hits = { a: 0, b: 0, c: 0 } as Record<string, number>; for (let i = 0; i < 3000; i++) hits[drawWinner(es)!.winner.id]++;
    for (const k of Object.keys(hits)) expect(hits[k]).toBeGreaterThan(800);
  });
  it("entry references are unique-looking and safe to read out", () => { const s = new Set(Array.from({ length: 500 }, newEntryReference)); expect(s.size).toBe(500); for (const r of s) expect(r).toMatch(/^YQ-[A-Z2-9]{8}$/); });
});
import { trackedUrl } from "../src/lib/tracked-links";
describe("tracked links", () => {
  it("builds attributed links and refuses unknown sources", () => {
    expect(trackedUrl("https://yaqeencollective.com", "community", "packaging", "winter launch")).toMatch(/^https:\/\/yaqeencollective\.com\/community\?source=qr&utm_source=packaging&utm_medium=print&campaign=winter-launch/);
    expect(trackedUrl("https://yaqeencollective.com/", "whatsapp", "instagram", "x")).toBe("https://yaqeencollective.com/go/whatsapp/channel?source=instagram&campaign=x");
    expect(trackedUrl("https://x.test", "community", "nope")).toBeNull();
  });
  it("keeps the follower count self-reported and sane", () => {
    expect(parseCommunityConfig({ whatsappFollowers: "120" })).toMatchObject({ ok: true, value: { whatsappFollowers: 120 } });
    expect(parseCommunityConfig({ whatsappFollowers: -1 }).ok).toBe(false);
  });
});
import { purgeDue } from "../src/lib/giveaway-retention";
describe("giveaway retention", () => {
  const g = { status: "drawn", closes_at: "2027-02-05T23:59:00Z", fulfilment: "delivered", hasDraw: true };
  it("erases only after 90 days, and never while a prize is still being fulfilled", () => {
    expect(purgeDue(g, new Date("2027-04-01T00:00:00Z")).due).toBe(false);
    expect(purgeDue(g, new Date("2027-05-10T00:00:00Z")).due).toBe(true);
    expect(purgeDue({ ...g, fulfilment: "contacted" }, new Date("2027-06-01T00:00:00Z")).due).toBe(false);
    expect(purgeDue({ ...g, status: "approved" }, new Date("2027-06-01T00:00:00Z")).due).toBe(false);
    expect(purgeDue({ ...g, hasDraw: false, fulfilment: null }, new Date("2027-06-01T00:00:00Z")).due).toBe(true);
  });
});
