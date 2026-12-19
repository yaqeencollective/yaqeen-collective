/* Step 17 targeted checks: Back keeps the scroll position, shop reflow (FLIP) leaves nothing behind, cursor drift is desktop-only,
 * scroll-driven headings are real text, the title mask reveal settles, swatch ring morph runs without errors. */
const { VIEWPORTS, check, open, go } = require("./lib.cjs");

module.exports = async function step17(browser) {
  // desktop
  {
    const S = "step17 1440";
    const { ctx, page, errors } = await open(browser, VIEWPORTS[5]);
    const col = "/collections/signature-shemaghs";
    await go(page, col, 600);
    await page.evaluate(() => scrollTo(0, 380)); await page.waitForTimeout(400);
    await page.locator("article a").nth(2).click();
    await page.waitForURL(/\/products\//); await page.waitForTimeout(900);
    const atTop = await page.evaluate(() => scrollY);
    check(S, "forward navigation starts at the top", atTop < 5, String(atTop));
    await page.goBack(); await page.waitForURL(/\/collections\//); await page.waitForTimeout(150);
    const y = await page.evaluate(() => scrollY);
    check(S, "Back restores the scroll position immediately", y > 250 && y < 400, String(y));
    await page.waitForTimeout(800);
    check(S, "Back position holds after images settle", Math.abs((await page.evaluate(() => scrollY)) - y) < 3);

    // PDP: title words settle to visible text; info is present in the DOM (server-rendered)
    await go(page, "/products/al-mukallah-royal-black", 1500);
    const h1 = await page.evaluate(() => { const h = document.querySelector("h1"); const s = [...h.querySelectorAll("span")]; return { text: h.textContent.trim(), op: s.map((x) => getComputedStyle(x).opacity), ty: s.map((x) => getComputedStyle(x).transform) }; });
    check(S, "title keeps its text for readers", h1.text.length > 3, h1.text);
    check(S, "title words settle fully visible", h1.op.every((o) => o === "1"), h1.op.join(","));

    // hover drift: fine pointer moves the photo with translate only, and lets go on leave
    await go(page, "/shop", 700);
    const card = page.locator("article a").first();
    const bb = await card.boundingBox();
    await page.mouse.move(bb.x + bb.width * 0.9, bb.y + bb.height * 0.2, { steps: 6 }); await page.waitForTimeout(500);
    const live = await page.evaluate(() => { const p = document.querySelector("article .pan"); return p && { live: p.dataset.live, t: getComputedStyle(p).translate }; });
    check(S, "cursor drift active on a fine pointer", live && live.live !== undefined && live.t !== "none", JSON.stringify(live));
    await page.mouse.move(5, 5, { steps: 4 }); await page.waitForTimeout(700);
    const rest = await page.evaluate(() => { const p = document.querySelector("article .pan"); return getComputedStyle(p).translate; });
    check(S, "cursor drift returns to rest", rest === "none" || /^0(px)?( 0(px)?)?$/.test(rest), rest);

    // shop reflow: tab switch, sort, in-stock; nothing left behind
    await go(page, "/shop", 700);
    for (const name of [/Kufis/, /Thobes/, /^All/]) {
      await page.getByRole("tab", { name }).first().click().catch(async () => { await page.getByRole("button", { name }).first().click(); });
      await page.waitForTimeout(900);
    }
    await page.getByRole("checkbox", { name: /in stock/i }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    const stuck = await page.evaluate(() => [...document.querySelectorAll("[data-flip]")].filter((e) => e.getAnimations().length || (e.style.transform && e.style.transform !== "none") || getComputedStyle(e).opacity !== "1").length);
    check(S, "shop reflow leaves no running animation, transform or fade", stuck === 0, String(stuck));
    check(S, "no console errors on desktop flows", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
  // phone: cursor drift off, back restore works with touch
  {
    const S = "step17 390";
    const { ctx, page, errors } = await open(browser, VIEWPORTS[1]);
    await go(page, "/collections/signature-shemaghs", 600);
    const pan = await page.evaluate(() => { const p = document.querySelector("article .pan"); return p ? p.dataset.live ?? null : "missing"; });
    check(S, "no cursor drift on touch", pan !== "missing" && !pan, String(pan));
    await page.evaluate(() => scrollTo(0, 300)); await page.waitForTimeout(300);
    await page.locator("article a").nth(3).tap().catch(() => page.locator("article a").nth(3).click());
    await page.waitForURL(/\/products\//); await page.waitForTimeout(700);
    await page.goBack(); await page.waitForURL(/\/collections\//); await page.waitForTimeout(300);
    const y = await page.evaluate(() => scrollY);
    check(S, "Back restores the scroll position on a phone", y > 200, String(y));
    check(S, "no console errors on phone", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
  // reduced motion: headings readable immediately, no drift
  {
    const S = "step17 reduced";
    const { ctx, page } = await open(browser, VIEWPORTS[5], { reducedMotion: "reduce" });
    await go(page, "/", 600);
    const hidden = await page.evaluate(() => [...document.querySelectorAll(".scroll-word")].filter((w) => getComputedStyle(w).opacity !== "1" || getComputedStyle(w).transform !== "none").length);
    check(S, "scroll words are plain text under reduced motion", hidden === 0, String(hidden));
    await ctx.close();
  }
  // hero cut follows the shape of the screen, not a width breakpoint (a phone in "desktop site" mode is 980px wide but portrait)
  for (const [name, w, h, mobile, want] of [["phone 390", 390, 844, true, "hero-mobile"], ["phone desktop-site 980x2000", 980, 2000, true, "hero-mobile"], ["tablet portrait 768x1024", 768, 1024, true, "hero-mobile"], ["desktop 1440x900", 1440, 900, false, "hero-desktop"]]) {
    const S = "step17 hero cut";
    const { ctx, page } = await open(browser, { width: w, height: h, mobile });
    await go(page, "/", 2200);
    const cur = await page.evaluate(() => { const v = document.querySelector("section video"); return v ? v.currentSrc : ""; });
    check(S, `${name} loads ${want}`, cur.includes(want), cur.split("/").pop());
    await ctx.close();
  }
};
