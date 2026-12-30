import { describe, expect, it } from "vitest";
import { DEFAULT_POPUP, POPUP_PRESETS, parsePopupConfig, popupBlockedPath, popupCopy, popupCtaHref, popupDue, popupRates } from "../src/lib/popup";

describe("pop-up settings", () => {
  it("defaults to a hidden draft with the agreed copy, a 5 second delay and a 7 day pause after closing", () => {
    const d = parsePopupConfig({}); expect(d.status).toBe("draft"); expect(d.headline).toBe("Win a shemagh.\nAnd a kufi."); expect(d.unlockLine).toBe("Unlocks at {milestone} WhatsApp followers.");
    expect(d.supportLine).toBe("Beneficial reminders. Exclusive offers. Early access."); expect(d.ctaLabel).toBe("Join the WhatsApp Channel"); expect(d.delaySeconds).toBe(5); expect(d.dismissDays).toBe(7); expect(d.milestone).toBe(100);
    expect("images" in d).toBe(false);
  });
  it("accepts only safe input: bounded numbers, site-only links, /media images, known status and kind", () => {
    const c = parsePopupConfig({ status: "live", kind: "ramadan", headline: "  Hello  ", delaySeconds: 9999, dismissDays: 0, scrollPercent: "x", detailsHref: "https://evil.example", ctaTarget: "custom", ctaHref: "//evil.example", campaign: "Bad Name!", quietPaths: ["/ok", "no-slash", "/x y"] });
    expect(c).toMatchObject({ status: "live", kind: "ramadan", headline: "Hello", delaySeconds: 5, dismissDays: 7, scrollPercent: 30, detailsHref: DEFAULT_POPUP.detailsHref, ctaTarget: "custom", ctaHref: "", campaign: "first-giveaway" });
    expect(c.quietPaths).toEqual(["/ok"]);
    expect(parsePopupConfig({ status: "bogus", kind: "bogus" })).toMatchObject({ status: "draft", kind: "giveaway" });
  });
  it("limits text length so the design cannot overflow, and keeps the two-line headline", () => { expect(parsePopupConfig({ headline: "x".repeat(500) }).headline.length).toBe(70); expect(parsePopupConfig({ headline: "Win a shemagh.\r\nAnd a kufi." }).headline).toBe("Win a shemagh.\nAnd a kufi."); });
  it("offers presets for Ramadan, offers and launches without changing the safety limits", () => {
    for (const k of Object.keys(POPUP_PRESETS) as (keyof typeof POPUP_PRESETS)[]) { const c = parsePopupConfig({ ...DEFAULT_POPUP, ...POPUP_PRESETS[k] }); expect(c.headline.length).toBeGreaterThan(5); expect(c.headline.length).toBeLessThanOrEqual(70); }
  });
});
describe("where it may appear", () => {
  it("never on checkout, the bag, admin or the API, whatever the settings say", () => {
    for (const p of ["/checkout", "/checkout/success", "/cart", "/admin/growth", "/api/popup/event"]) expect(popupBlockedPath(p, [])).toBe(true);
    for (const p of ["/", "/products/black-shemagh", "/collections/shemaghs", "/winter-drop", "/pages/about"]) expect(popupBlockedPath(p, DEFAULT_POPUP.quietPaths)).toBe(false);
  });
  it("is hidden on pages that already carry the same ask", () => { for (const p of ["/community", "/whatsapp", "/links", "/giveaway/community-draw-1"]) expect(popupBlockedPath(p, DEFAULT_POPUP.quietPaths)).toBe(true); });
});
describe("not repeating", () => {
  const day = 86_400_000, now = Date.UTC(2027, 0, 10); const cfg = { dismissDays: 7, clickedDays: 30 };
  it("shows to a new visitor", () => expect(popupDue(null, now, cfg)).toBe(true));
  it("stays away for 7 days after it is closed, then returns", () => { expect(popupDue({ dismissedAt: now - 6 * day }, now, cfg)).toBe(false); expect(popupDue({ dismissedAt: now - 8 * day }, now, cfg)).toBe(true); });
  it("stays away for 30 days after the join tap", () => { expect(popupDue({ clickedAt: now - 20 * day }, now, cfg)).toBe(false); expect(popupDue({ clickedAt: now - 31 * day }, now, cfg)).toBe(true); });
  it("does not nag on every page when it was shown and ignored: once a day at most", () => { expect(popupDue({ shownAt: now - 3_600_000 }, now, cfg)).toBe(false); expect(popupDue({ shownAt: now - 2 * day }, now, cfg)).toBe(true); });
});
describe("copy and links", () => {
  it("asks for the follow first and promotes the giveaway only after the phase is switched", () => {
    expect(popupCopy(DEFAULT_POPUP)).toMatchObject({ headline: DEFAULT_POPUP.headline, unlock: "Unlocks at 100 WhatsApp followers.", ctaKind: "primary" });
    expect(popupCopy({ ...DEFAULT_POPUP, milestone: 250 }).unlock).toBe("Unlocks at 250 WhatsApp followers.");
    expect(popupCopy({ ...DEFAULT_POPUP, phase: "giveaway" })).toMatchObject({ headline: DEFAULT_POPUP.giveawayHeadline, ctaKind: "details" });
    expect(popupCopy({ ...DEFAULT_POPUP, phase: "giveaway", kind: "ramadan" }).ctaKind).toBe("primary");
  });
  it("sends the main button through the tracked WhatsApp link, tagged with the campaign", () => {
    expect(popupCtaHref(DEFAULT_POPUP)).toBe("/go/whatsapp/channel?source=popup&campaign=first-giveaway");
    expect(popupCtaHref({ ...DEFAULT_POPUP, ctaTarget: "custom", ctaHref: "/winter-drop" })).toBe("/winter-drop");
  });
  it("reports click rates, never follower conversion", () => {
    const r = popupRates({ impressions: 200, dismissals: 120, detailsClicks: 10, whatsappLinkClicks: 30, entries: null }); expect(r).toEqual({ dismissRate: 0.6, clickRate: 0.15, detailsRate: 0.05 });
    expect(popupRates({ impressions: 0, dismissals: 0, detailsClicks: 0, whatsappLinkClicks: 0, entries: null }).clickRate).toBeNull(); expect(Object.keys(r).join()).not.toMatch(/follow/i);
  });
});
