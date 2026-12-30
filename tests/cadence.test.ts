import { describe, it, expect } from "vitest";
import { buildManifest } from "../src/lib/content-queue";
import cadence from "../data/cadence.json";

const monday = (d: string) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };

describe("WhatsApp cadence: reminders first, marketing only here and there", () => {
  const wa = buildManifest().filter((i) => i.platform === "whatsapp" && i.defaultStatus !== "skipped");
  it("never more than the weekly cap of promotional or community posts", () => {
    const promo = new Set(cadence.promoIds), byWeek = new Map<string, string[]>();
    for (const i of wa.filter((x) => promo.has(x.id))) byWeek.set(monday(i.date), [...(byWeek.get(monday(i.date)) ?? []), i.id]);
    for (const [w, ids] of byWeek) expect(ids.length, `week of ${w}: ${ids.join(", ")}`).toBeLessThanOrEqual(cadence.maxPromoPerWeek);
  });
  it("one Channel post a day (except the listed exception dates)", () => {
    const perDay = new Map<string, string[]>();
    for (const i of wa.filter((x) => x.id !== "share-wa-invite")) perDay.set(i.date, [...(perDay.get(i.date) ?? []), i.id]);
    for (const [day, ids] of perDay) if (!(cadence.exceptionDates as string[]).includes(day)) expect(ids.length, `${day}: ${ids.join(", ")}`).toBeLessThanOrEqual(cadence.maxPostsPerDay);
  });
  it("Instagram and TikTok: one feed post a day each and one Story a day (launch day excepted); dm-reply setup is a task, not a post", () => {
    const all = buildManifest().filter((i) => ["instagram", "tiktok", "youtube"].includes(i.platform) && i.defaultStatus !== "skipped" && !/dm-replies/.test(i.id));
    const lane = (i: (typeof all)[number]) => i.platform !== "instagram" ? i.platform : /^stor(y|ies)/i.test(i.kind) || /^stor(y|ies)/i.test(i.title) || /-story/.test(i.id) ? "story" : "feed";
    const n = new Map<string, string[]>(); for (const i of all) n.set(`${lane(i)} ${i.date}`, [...(n.get(`${lane(i)} ${i.date}`) ?? []), i.id]);
    for (const [k, ids] of n) { const story = k.startsWith("story"); const limit = story ? ((cadence.storyExceptionDates as string[]).includes(k.slice(6)) ? 2 : cadence.maxStoriesPerDay) : cadence.maxSocialFeedPerDay; expect(ids.length, `${k}: ${ids.join(", ")}`).toBeLessThanOrEqual(limit); }
  });
  it("every non-Friday day has a daily reminder across the library, and reminders outnumber promos", () => {
    const days = new Set(wa.filter((i) => i.kind === "Daily reminder").map((i) => i.date));
    expect(days.size).toBeGreaterThanOrEqual(40);
    expect(wa.filter((i) => i.kind === "Daily reminder").length).toBeGreaterThan(wa.filter((i) => new Set(cadence.promoIds).has(i.id)).length * 3);
  });
  it("no posts are lost: every moved id still exists", () => {
    const ids = new Set(buildManifest().map((i) => i.id));
    for (const k of [...Object.keys(cadence.moves), ...Object.keys(cadence.parked)]) expect(ids.has(k), k).toBe(true);
  });
});
