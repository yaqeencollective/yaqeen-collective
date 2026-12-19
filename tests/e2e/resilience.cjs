/* Resilience: content without JS, slow network, failed requests, honest unavailable states. */
const { BASE, VIEWPORTS, THOBE, check, open, go } = require("./lib.cjs");

module.exports = async function resilience(browser) {
  // Without JavaScript the essentials are still there (server-rendered, animation never gates content)
  {
    const S = "no-js";
    const { ctx, page } = await open(browser, VIEWPORTS[5], { javaScriptEnabled: false });
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.waitForTimeout(1500);
    check(S, "home: headline visible", await page.locator("h1").first().isVisible());
    check(S, "home: nav links present", (await page.locator("header a").count()) >= 4);
    // Every route must show its real content (never an indefinite loading skeleton) with JavaScript off.
    for (const r of ["/shop", "/collections/kufis", THOBE, "/pages/about"]) {
      await page.goto(BASE + r, { waitUntil: "load" });
      await page.waitForTimeout(500);
      const skeleton = await page.locator('[role="status"][aria-label="Loading"]').count();
      const visible = (await page.locator("h1").first().isVisible()) && /£\d|\w{20}/.test(await page.locator("main").innerText());
      check(S, `${r}: real content visible, no skeleton`, visible && skeleton === 0, `h1/content visible=${visible} skeletons=${skeleton}`);
    }
    await ctx.close();
  }

  // Slow network (~slow 3G): the page still becomes usable, and content is not hidden behind scripts
  {
    const S = "slow-network";
    const { ctx, page } = await open(browser, VIEWPORTS[1]);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
    const t0 = Date.now();
    await page.goto(BASE + "/shop", { waitUntil: "commit" });
    await page.locator("article").first().waitFor({ state: "visible", timeout: 20000 });
    const ms = Date.now() - t0;
    check(S, "shop usable on slow 3G within 15s", ms < 15000, `${ms}ms`);
    check(S, "layout holds while images arrive (no overflow)", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await ctx.close();
  }

  // Failed request: the form says so plainly and lets the shopper try again
  {
    const S = "failed-request";
    const { ctx, page } = await open(browser, VIEWPORTS[1]);
    await go(page, "/community");
    await page.route("**/api/subscribe", (r) => r.abort());
    await page.locator("input[type=email]").first().fill("playwright-test@example.invalid");
    const consent = page.locator("input[name=consent]");
    if (await consent.count()) await consent.check();
    const submit = page.locator("form button[type=submit]").first();
    await submit.click();
    await page.waitForTimeout(1200);
    const alert = (await page.locator('[role="alert"]').allInnerTexts()).join(" ").trim();
    check(S, "network failure shows an inline error", alert.length > 0, alert);
    check(S, "submit is available again", await submit.isEnabled());
    await ctx.close();
  }

  // Honest unavailable states: without Stripe the bag offers email ordering, never a dead checkout
  {
    const S = "honest-states";
    const { ctx, page } = await open(browser, VIEWPORTS[1]);
    await go(page, THOBE, 500);
    await page.getByRole("button", { name: /^Add to bag$/ }).first().click();
    await page.waitForTimeout(700);
    const text = await page.locator('[role="dialog"]').innerText();
    const live = /Secure payment via Stripe/.test(text);
    check(S, "no 'secure payment' claim unless checkout is live", live || !/Secure payment/.test(text));
    check(S, "bag offers a working route to order", /Checkout|Email us to order/.test(text));
    check(S, "shipping figures come from settings (threshold shown)", /£\d+/.test(text));
    await ctx.close();
  }
};
