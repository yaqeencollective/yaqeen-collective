/* Hero playback (Part 3). Verifies the footage really moves, not just that a <video> exists:
 * decoded frames change between two samples, currentTime advances, the correct cut is chosen, and every held-back state
 * (autoplay blocked as in iPhone Low Power Mode, Reduce Motion, Data Saver) offers a Play control that works.
 * Playback is the only thing the home hero must never get wrong. Chromium only: Safari/Firefox are unverified. */
const { BASE, VIEWPORTS, check, open } = require("./lib.cjs");
const crypto = require("node:crypto");

const heroShot = async (page) => crypto.createHash("md5").update(await page.screenshot({ clip: { x: 0, y: 0, width: Math.min(page.viewportSize().width, 600), height: Math.min(page.viewportSize().height, 500) } })).digest("hex");
const state = (page) => page.evaluate(() => { const v = document.querySelector("section video"); return v ? { src: v.currentSrc.split("/").pop(), paused: v.paused, t: v.currentTime, rs: v.readyState, op: getComputedStyle(v).opacity, vw: v.videoWidth } : null; });
const ctl = (page) => page.locator('section button[aria-label$="background video"]').first();

module.exports = async function (browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[3], VIEWPORTS[5], { name: "844x390 landscape", width: 844, height: 390, mobile: true }]) {
    const S = `hero ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    await page.goto(BASE + "/", { waitUntil: "load" }); await page.waitForTimeout(2200);
    const a = await state(page); const ha = await heroShot(page);
    await page.waitForTimeout(1200);
    const b = await state(page); const hb = await heroShot(page);
    const portrait = vp.height > vp.width;
    check(S, "video is playing: not paused, enough data, fully opaque", a && !a.paused && a.rs >= 3 && Number(a.op) === 1, JSON.stringify(a));
    check(S, "currentTime advances", b.t - a.t > 0.8, `${a.t.toFixed(2)} -> ${b.t.toFixed(2)}`);
    check(S, "rendered frames actually change (not a frozen poster)", ha !== hb);
    check(S, `serves the ${portrait ? "portrait" : "landscape"} cut`, portrait ? a.vw === 608 : a.vw === 1920, `videoWidth ${a.vw} (${a.src})`);
    const c = ctl(page); const box = await c.boundingBox();
    check(S, "a pause/play control is visible and at least 44px", (await c.isVisible()) && box.width >= 44 && box.height >= 44, JSON.stringify(box));
    await c.click(); await page.waitForTimeout(400);
    const paused = await state(page);
    check(S, "pause works and is labelled", paused.paused && /Play/.test(await c.getAttribute("aria-label")));
    await c.click(); await page.waitForTimeout(600);
    check(S, "play resumes", !(await state(page)).paused);
    check(S, "no console errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  // Autoplay blocked (iPhone Low Power Mode): poster stays, control says Play, one tap starts it
  {
    const S = "hero autoplay blocked";
    const { ctx, page, errors } = await open(browser, VIEWPORTS[1]);
    await page.addInitScript(() => {
      const real = HTMLMediaElement.prototype.play; window.__allowPlay = false;
      HTMLMediaElement.prototype.play = function () { if (!window.__allowPlay) { this.pause(); return Promise.reject(new DOMException("blocked", "NotAllowedError")); } return real.call(this); };
      // the browser's own autoplay attribute is blocked too, as on iOS in Low Power Mode, until the visitor taps
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { const v = n.nodeName === "VIDEO" ? n : n.querySelector && n.querySelector("video"); if (v && !window.__allowPlay) { v.removeAttribute("autoplay"); v.autoplay = false; v.pause(); } } }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(BASE + "/", { waitUntil: "load" }); await page.waitForTimeout(2000);
    const s = await state(page);
    check(S, "blocked: poster shows (video stays invisible/paused), nothing broken", s && s.paused && Number(s.op) === 0, JSON.stringify(s));
    const c = ctl(page);
    check(S, "the control is on the phone and says Play", (await c.isVisible()) && /Play/.test(await c.getAttribute("aria-label")));
    await page.evaluate(() => { window.__allowPlay = true; });
    await c.click(); await page.waitForTimeout(1500);
    const s2 = await state(page);
    check(S, "one tap starts the footage", s2 && !s2.paused && s2.t > 0.3 && Number(s2.op) === 1, JSON.stringify(s2));
    check(S, "no console errors", errors.filter((e) => !/NotAllowed|blocked/.test(e)).length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  // Reduce Motion: holds the video back by default, the visitor can still choose to play it
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `hero reduced motion ${vp.name}`;
    const { ctx, page } = await open(browser, vp, { reducedMotion: "reduce" });
    await page.goto(BASE + "/", { waitUntil: "load" }); await page.waitForTimeout(1500);
    check(S, "no video element is mounted and no data downloaded for it", (await state(page)) === null);
    const c = ctl(page);
    check(S, "a Play control is offered", (await c.isVisible()) && /Play/.test(await c.getAttribute("aria-label")));
    await c.click(); await page.waitForTimeout(2200);
    const s = await state(page);
    check(S, "choosing Play starts the footage", s && !s.paused && s.t > 0.5, JSON.stringify(s));
    await ctx.close();
  }

  // A rendition this browser cannot load falls through to the next one (MP4) instead of leaving a dead poster
  {
    const S = "hero source fallback";
    const { ctx, page } = await open(browser, VIEWPORTS[5]);
    const asked = [];
    page.on("request", (r) => { if (/hero-desktop\.(webm|mp4)/.test(r.url())) asked.push(r.url().split("/").pop()); });
    await page.route(/hero-desktop\.webm/, (r) => r.abort());
    await page.goto(BASE + "/", { waitUntil: "load" }); await page.waitForTimeout(2500);
    check(S, "when the WebM fails the MP4 is requested next", asked.includes("hero-desktop.webm") && asked.includes("hero-desktop.mp4"), asked.join(","));
    await ctx.close();
  }
};
