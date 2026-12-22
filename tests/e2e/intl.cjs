/* International delivery in the bag. Level: LOCAL BROWSER + REAL SERVER CODE, local catalogue, TEST rates (not Royal Mail prices).
 * Run: INTL_SHIPPING_FIXTURE=tests/fixtures/intl-shipping.json COLLECT_CUSTOMER_DATA=on COMMERCE_PROVIDER=local NEXT_DIST_DIR=.next-intl npx next dev -p 3104
 *      E2E_INTL_BASE=http://localhost:3104 npm run e2e -- intl */
const { VIEWPORTS, check } = require("./lib.cjs");
const BASE = process.env.E2E_INTL_BASE || "http://localhost:3104";
const THOBE = "/products/white-saudi-thobe-ad-daffa";
module.exports = async function intl(browser) {
  const S = "intl";
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const W = `${S} ${vp.width}`;
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
    const page = await ctx.newPage();
    await page.goto(BASE + THOBE, { waitUntil: "load" }); await page.waitForTimeout(1500);
    const add = page.getByRole("button", { name: /add to bag/i }).first();
    if (!(await add.count())) { check(W, "add to bag present (data collection on, local stock)", false); await ctx.close(); continue; }
    await add.click(); await page.waitForTimeout(600);
    await page.goto(BASE + "/cart", { waitUntil: "load" }); await page.waitForTimeout(1500);
    const sel = page.locator("#dest");
    check(W, "destination picker shows when a destination is offered", await sel.count() === 1);
    const opts = await sel.locator("option").allInnerTexts();
    check(W, "only United Kingdom and enabled destinations are listed (no unverified Germany)", JSON.stringify(opts) === JSON.stringify(["United Kingdom", "France"]), JSON.stringify(opts));
    await sel.selectOption("FR"); await page.waitForTimeout(1500);
    const t = await page.locator("aside").innerText();
    // 900g + 80g packaging = 980g -> 1000g band: standard 8.20 + 1.50 = 9.70 -> 10.00; tracked 19.00 + 1.50 -> 21.00
    check(W, "exact standard price shown before payment (GBP 10.00)", /International Standard[\s\S]*£10\.00/.test(t), t.slice(0, 300));
    check(W, "tracked option shown (GBP 21.00)", /International Tracked[\s\S]*£21\.00/.test(t));
    check(W, "customs note shown", /TEST NOTE: import VAT/.test(t));
    check(W, "delivery line and total include the chosen service", /Delivery\s*£10\.00/.test(t.replace(/\n/g, "")) , t.replace(/\n/g, " | ").slice(0, 400));
    await page.getByLabel(/International Tracked/).check().catch(async () => { await page.getByText(/International Tracked/).click(); });
    await page.waitForTimeout(500);
    check(W, "switching service updates delivery to GBP 21.00", /£21\.00/.test(await page.locator("aside dl").innerText()));
    check(W, "no horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await sel.selectOption("GB"); await page.waitForTimeout(500);
    check(W, "back to UK restores the original wording", /Calculated at checkout/.test(await page.locator("aside dl").innerText()));
    // The server refuses what the picker never offers
    const q = (country) => fetch(BASE + "/api/shipping/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ variantId: "x", quantity: 1 }], country }) }).then((r) => r.status);
    check(W, "quote API refuses an unverified country", (await q("DE")) === 400);
    check(W, "quote API refuses a blocked country", (await q("RU")) === 400);
    await ctx.close();
  }
};
