/* Customer journey at every viewport: navigation, discovery, search, product, bag, forms, links. */
const { BASE, VIEWPORTS, THOBE, check, open, go, dialogs } = require("./lib.cjs");

module.exports = async function journey(browser) {
  for (const vp of VIEWPORTS) {
    const S = `journey ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);

    // 1. Home + hero
    await go(page, "/", 900);
    check(S, "hero headline visible", await page.locator("h1").first().isVisible());
    check(S, "no horizontal overflow (home)", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    check(S, "hero video element present", (await page.locator("section video").count()) >= 1 || (await page.locator("section img").count()) >= 1);

    // 2. Navigation
    if (vp.width >= 1024) {
      const links = page.locator('nav[aria-label="Main"] a');
      check(S, "desktop nav has links", (await links.count()) >= 4);
      await links.nth(1).hover();
      await page.waitForTimeout(250);
      const ind = await page.evaluate(() => document.querySelector('nav[aria-label="Main"] .slider')?.getAttribute("data-ready"));
      check(S, "nav indicator placed", ind === "true", String(ind));
    } else {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.waitForTimeout(450);
      check(S, "menu opens", (await dialogs(page)) === 1);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
      check(S, "menu closes + focus returns", (await dialogs(page)) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Open menu");
    }

    // 3. Shop: tabs, sort, in-stock
    await go(page, "/shop");
    const tabs = page.getByRole("tab");
    check(S, "shop category tabs", (await tabs.count()) >= 3);
    await tabs.nth(2).click();
    await page.waitForTimeout(500);
    check(S, "tab selected", (await tabs.nth(2).getAttribute("aria-selected")) === "true");
    const cards = await page.locator("article").count();
    check(S, "filtered cards shown", cards > 0);
    if (vp.width >= 640) {
      await page.getByRole("button", { name: /^Sort/ }).click();
      await page.waitForTimeout(300);
      await page.getByRole("menuitemradio", { name: /low to high/ }).click();
      await page.waitForTimeout(400);
      check(S, "sort applied", /low to high/.test(await page.getByRole("button", { name: /^Sort/ }).innerText()));
    } else {
      await page.locator("select").selectOption("price-asc");
      await page.waitForTimeout(300);
      check(S, "sort applied (native)", (await page.locator("select").inputValue()) === "price-asc");
    }

    // 4. Collection with featured lead
    await go(page, "/collections/signature-shemaghs");
    check(S, "collection grid", (await page.locator("article").count()) >= 4);

    // 5. Search
    await go(page, "/");
    await page.getByRole("button", { name: "Search" }).click();
    await page.waitForTimeout(400);
    const box = page.getByRole("combobox", { name: "Search products" });
    check(S, "search input focused", await box.evaluate((e) => e === document.activeElement));
    await box.fill("thobe");
    await page.waitForTimeout(200);
    const opts = await page.getByRole("option").count();
    check(S, "search returns results", opts > 0, String(opts));
    await box.press("ArrowDown");
    check(S, "arrow key selects result", (await page.locator('[role=option][aria-selected=true]').count()) === 1);
    await box.fill("zzzzqq");
    await page.waitForTimeout(150);
    check(S, "no-results message", /No results/.test(await page.locator('[role="dialog"]').innerText()));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);
    check(S, "search closes + focus returns", (await dialogs(page)) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Search");

    // 6. Product: size, add, bag, quantity, remove, empty
    await go(page, THOBE, 700);
    const pills = page.locator("fieldset button[aria-pressed]");
    check(S, "size pills", (await pills.count()) >= 3);
    await pills.nth(1).click();
    await page.waitForTimeout(300);
    check(S, "size selected", (await pills.nth(1).getAttribute("aria-pressed")) === "true");
    await page.getByRole("button", { name: /^Add to bag$/ }).first().click();
    await page.waitForTimeout(700);
    check(S, "bag opens after add", (await dialogs(page)) === 1 && /Bag/.test(await page.locator('[role="dialog"] h2').first().innerText()));
    await page.getByRole("button", { name: "Increase quantity" }).first().click();
    await page.waitForTimeout(300);
    check(S, "quantity increments", (await page.locator('[role="dialog"] li [aria-live="polite"]').first().innerText()) === "2");
    const sub1 = await page.locator('[role="dialog"]').innerText();
    check(S, "subtotal shown", /Subtotal/.test(sub1));
    check(S, "free-delivery progress", (await page.getByRole("progressbar").count()) === 1);
    await page.getByRole("button", { name: /^Remove/ }).first().click();
    await page.waitForTimeout(700);
    check(S, "empty bag state", /Your bag is empty/.test(await page.locator('[role="dialog"]').innerText()));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(450);
    check(S, "bag closes, nothing left mounted", (await dialogs(page)) === 0);

    // 7. Gallery / zoom (desktop tile or mobile slide)
    await go(page, THOBE, 600);
    const tile = page.locator(vp.width >= 768 ? "#pgd-0" : "#pg-0");
    await tile.click();
    await page.waitForTimeout(400);
    check(S, "viewer opens", (await dialogs(page)) === 1);
    await page.getByRole("button", { name: "Zoom in" }).first().click();
    await page.waitForTimeout(400);
    check(S, "zoom toggles", (await page.locator("[data-zoomed=true]").count()) === 1);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    check(S, "viewer closes + focus returns", (await dialogs(page)) === 0 && (await page.evaluate(() => document.activeElement?.id)) !== "");

    // 8. Size guide (if offered)
    const guide = page.getByRole("button", { name: /size guide/i });
    if (await guide.count()) {
      await guide.first().click();
      await page.waitForTimeout(450);
      check(S, "size guide opens", (await dialogs(page)) === 1);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
    }

    // 9. Quick add on a card
    await go(page, "/collections/signature-shemaghs");
    const quick = page.getByRole("button", { name: /^Add .* to bag$/ }).first();
    if (await quick.count()) {
      await quick.click();
      await page.waitForTimeout(600);
      check(S, "quick add opens bag", (await dialogs(page)) === 1);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
    }

    // 10. Forms answer honestly (no Supabase in the build environment)
    await go(page, "/community");
    const email = page.locator("input[type=email]").first();
    await email.fill("playwright-test@example.invalid");
    const consent = page.locator("input[name=consent]");
    if (await consent.count()) await consent.check();
    await page.locator("form button[type=submit]").first().click();
    await page.waitForTimeout(1200);
    const msg = (await page.locator('[role="alert"], [role="status"]').allInnerTexts()).join(" ").trim();
    check(S, "community signup gives a clear response", msg.length > 0, msg);
    check(S, "no false success without a backend", !/welcome to the community|you're in|subscribed/i.test(msg) || /soon|unavailable|try again/i.test(msg), msg);

    await go(page, "/partnerships");
    check(S, "partnership form has required fields", (await page.locator("form [required]").count()) >= 2);

    // 11. Links: every header/footer link resolves
    await go(page, "/");
    const hrefs = await page.$$eval("header a[href^='/'], footer a[href^='/']", (as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
    let bad = [];
    for (const h of hrefs) {
      const r = await page.request.get(BASE + h);
      if (r.status() >= 400) bad.push(`${h}:${r.status()}`);
    }
    check(S, `internal links resolve (${hrefs.length})`, bad.length === 0, bad.join(", "));

    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
};
