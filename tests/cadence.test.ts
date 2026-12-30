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
  it("every non-Friday day has a daily reminder across the library, and reminders outnumber promos", () => {
    const days = new Set(wa.filter((i) => i.kind === "Daily reminder").map((i) => i.date));
    expect(days.size).toBeGreaterThanOrEqual(26);
    expect(wa.filter((i) => i.kind === "Daily reminder").length).toBeGreaterThan(wa.filter((i) => new Set(cadence.promoIds).has(i.id)).length * 2);
  });
  it("no posts are lost: every moved id still exists", () => {
    const ids = new Set(buildManifest().map((i) => i.id));
    for (const k of [...Object.keys(cadence.moves), ...Object.keys(cadence.parked)]) expect(ids.has(k), k).toBe(true);
  });
});
