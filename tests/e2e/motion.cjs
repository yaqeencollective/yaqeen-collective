/* Motion behaviour: interruption, rapid repeated input, press feedback, timing, reduced motion. */
const { VIEWPORTS, THOBE, check, open, go, dialogs } = require("./lib.cjs");

const addThobe = async (page) => {
  await go(page, THOBE, 600);
  await page.getByRole("button", { name: /^Add to bag$/ }).first().click();
  await page.waitForTimeout(700);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(450);
};
const settled = (page) => page.evaluate(() => ({ lock: document.body.style.pointerEvents, over: document.body.style.overflow }));

module.exports = async function motion(browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `motion ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    await addThobe(page);

    // Bag: hammer open/close with irregular gaps, ending closed, then open
    const bagBtn = page.getByRole("button", { name: /Open bag/ });
    for (const gap of [40, 90, 30, 70, 55, 25, 80, 45]) {
      await bagBtn.click({ force: true });
      await page.waitForTimeout(gap);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(gap / 2);
    }
    await page.waitForTimeout(600);
    let s = await settled(page);
    check(S, "bag: rapid open/close ends closed and unlocked", (await dialogs(page)) === 0 && s.lock !== "none" && !s.over, JSON.stringify(s));
    await bagBtn.click();
    await page.waitForTimeout(40);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(60);
    await bagBtn.click(); // reopen mid-exit
    await page.waitForTimeout(700);
    const shown = await page.locator('[role="dialog"]').first().getAttribute("data-shown");
    const tf = await page.evaluate(() => getComputedStyle(document.querySelector('[role="dialog"]')).transform);
    check(S, "bag: reopen mid-exit settles open at rest position", shown === "true" && (tf === "none" || /matrix\(1, 0, 0, 1, 0, 0\)/.test(tf)), `${shown} ${tf}`);

    // Quantity spam: capped at 10, plus disabled, no stuck state
    const plus = page.getByRole("button", { name: "Increase quantity" }).first();
    for (let i = 0; i < 14; i++) await plus.click({ force: true, noWaitAfter: true }).catch(() => {});
    await page.waitForTimeout(400);
    check(S, "quantity: capped at 10", (await page.locator('[role="dialog"] li [aria-live="polite"]').first().innerText()) === "10");
    check(S, "quantity: plus disabled at cap", await plus.isDisabled());

    // Removal under repeated clicks removes once
    const rm = page.getByRole("button", { name: /^Remove/ }).first();
    await rm.click();
    await rm.click({ force: true, timeout: 400 }).catch(() => {});
    await page.waitForTimeout(700);
    check(S, "removal: folds away and leaves the empty state", /Your bag is empty/.test(await page.locator('[role="dialog"]').innerText()));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(450);

    // Exit timing: unmounted well inside 450ms
    await bagBtn.click();
    await page.waitForTimeout(500);
    const t0 = Date.now();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 1500 });
    check(S, "bag: exit completes within 450ms", Date.now() - t0 <= 450, `${Date.now() - t0}ms`);

    // Search + menu hammering
    for (let k = 0; k < 6; k++) { await page.getByRole("button", { name: "Search" }).click(); await page.waitForTimeout(50 + k * 7); await page.keyboard.press("Escape"); await page.waitForTimeout(30); }
    await page.waitForTimeout(500);
    check(S, "search: rapid toggles end closed", (await dialogs(page)) === 0);
    if (vp.width < 1024) {
      for (let k = 0; k < 6; k++) { await page.getByRole("button", { name: "Open menu" }).click(); await page.waitForTimeout(45 + k * 9); await page.keyboard.press("Escape"); await page.waitForTimeout(30); }
      await page.waitForTimeout(500);
      check(S, "menu: rapid toggles end closed", (await dialogs(page)) === 0);
    }
    // ⌘K opens search with no animation (keyboard actions are instant)
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(30);
    const op = await page.evaluate(() => getComputedStyle(document.querySelector('[role="dialog"]')).opacity);
    check(S, "search via keyboard is instant", Number(op) === 1, `opacity ${op} at 30ms`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);

    // Variants: twelve fast size changes, final choice wins
    await go(page, THOBE, 600);
    const pills = page.locator("fieldset button[aria-pressed]");
    const n = await pills.count();
    for (let i = 0; i < 12; i++) await pills.nth(i % n).click({ noWaitAfter: true });
    await page.waitForTimeout(400);
    check(S, "variants: last click wins", (await pills.nth(11 % n).getAttribute("aria-pressed")) === "true" && (await page.locator("fieldset button[aria-pressed=true]").count()) === 1);

    // Press feedback ~0.97
    const cta = page.getByRole("button", { name: /^Add to bag$/ }).first();
    await cta.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const box = await cta.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(220);
    const scale = await cta.evaluate((e) => { const cs = getComputedStyle(e); const s = parseFloat(cs.scale) || 1; return s * new DOMMatrix(cs.transform).a; }); // Tailwind drives `scale`, .press drives `transform`
    await page.mouse.up({});
    check(S, "press feedback: primary button scales to ~0.97", scale > 0.955 && scale < 0.985, String(scale));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);

    // Shop tab hammering
    await go(page, "/shop", 600);
    const tabs = page.getByRole("tab");
    const tn = await tabs.count();
    for (let i = 0; i < 10; i++) await tabs.nth(i % tn).click({ noWaitAfter: true });
    await page.waitForTimeout(700);
    const want = (9 % tn);
    check(S, "tabs: last click wins, grid visible", (await tabs.nth(want).getAttribute("aria-selected")) === "true" && (await page.locator("article").first().evaluate((e) => getComputedStyle(e.closest("li") || e).opacity)) === "1");
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
};

module.exports.reduced = async function reduced(browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `reduced-motion ${vp.name}`;
    const { ctx, page } = await open(browser, vp, { reducedMotion: "reduce" });
    await go(page, "/", 250);
    const h1 = await page.evaluate(() => { const e = document.querySelector("h1"); const r = e.getBoundingClientRect(); return { vis: r.height > 0, anim: e.querySelector("span span") ? getComputedStyle(e.querySelector("span span")).transform : "none" }; });
    check(S, "headline is in place immediately", h1.vis && (h1.anim === "none" || /matrix\(1, 0, 0, 1, 0, 0\)/.test(h1.anim)), JSON.stringify(h1));
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().duration > 5 && !(a.effect.target instanceof HTMLVideoElement)).map((a) => a.animationName || a.transitionProperty || "?"));
    check(S, "no movement animations running after load", running.length === 0, running.slice(0, 5).join(","));
    await go(page, THOBE, 400);
    await page.getByRole("button", { name: /^Add to bag$/ }).first().click();
    await page.waitForTimeout(120);
    const tf = await page.evaluate(() => getComputedStyle(document.querySelector('[role="dialog"]')).transform);
    check(S, "bag appears in place (no slide)", tf === "none" || /matrix\(1, 0, 0, 1, 0, 0\)/.test(tf), tf);
    await ctx.close();
  }
};
