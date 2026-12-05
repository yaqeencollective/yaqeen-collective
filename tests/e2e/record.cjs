/* npm run e2e:record : records short videos of the signature interactions into docs/step16/ (override with E2E_OUT).
 * Videos are Playwright .webm (viewport-sized, small). Needs the production build running on :3100. */
const fs = require("fs");
const path = require("path");
const { BASE, THOBE, launch } = require("./lib.cjs");

const OUT = path.resolve(__dirname, "../../", process.env.E2E_OUT || "docs/step16");
fs.mkdirSync(OUT, { recursive: true });

async function clip(browser, name, vp, run) {
  const dir = path.join(OUT, ".tmp-" + name);
  const ctx = await browser.newContext({ viewport: vp, isMobile: vp.width < 600, hasTouch: vp.width < 600, recordVideo: { dir, size: vp } });
  const page = await ctx.newPage();
  await run(page);
  const video = page.video();
  await ctx.close();
  const src = await video.path();
  fs.renameSync(src, path.join(OUT, name + ".webm"));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("recorded", name);
}
const wait = (p, ms) => p.waitForTimeout(ms);

(async () => {
  const browser = await launch();
  const D = { width: 1280, height: 720 }, M = { width: 390, height: 844 };

  await clip(browser, "home-hero-desktop", D, async (p) => {
    await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 2600);
    await p.mouse.wheel(0, 500); await wait(p, 900); await p.mouse.wheel(0, 900); await wait(p, 1200); await p.mouse.wheel(0, 900); await wait(p, 1200);
  });
  await clip(browser, "shop-tabs-morph-desktop", D, async (p) => {
    await p.goto(BASE + "/shop", { waitUntil: "load" }); await wait(p, 1200);
    const tabs = p.getByRole("tab");
    for (const i of [1, 2, 0]) { await tabs.nth(i).click(); await wait(p, 900); }
    await p.locator("article a").first().click(); await wait(p, 1400);
  });
  await clip(browser, "add-to-bag-desktop", D, async (p) => {
    await p.goto(BASE + THOBE, { waitUntil: "load" }); await wait(p, 1000);
    await p.locator("fieldset button[aria-pressed]").nth(2).click(); await wait(p, 500);
    await p.getByRole("button", { name: /^Add to bag$/ }).first().click(); await wait(p, 1400);
    await p.getByRole("button", { name: "Increase quantity" }).first().click(); await wait(p, 500);
    await p.getByRole("button", { name: "Increase quantity" }).first().click(); await wait(p, 700);
    await p.getByRole("button", { name: /^Remove/ }).first().click(); await wait(p, 1000);
  });
  await clip(browser, "bag-sheet-mobile", M, async (p) => {
    await p.goto(BASE + THOBE, { waitUntil: "load" }); await wait(p, 1000);
    await p.getByRole("button", { name: /^Add to bag$/ }).first().click(); await wait(p, 1500);
    await p.keyboard.press("Escape"); await wait(p, 700);
    await p.getByRole("button", { name: /Open bag/ }).click(); await wait(p, 1200);
  });
  await clip(browser, "menu-search-mobile", M, async (p) => {
    await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 1800);
    await p.getByRole("button", { name: "Open menu" }).click(); await wait(p, 1200);
    await p.keyboard.press("Escape"); await wait(p, 700);
    await p.getByRole("button", { name: "Search" }).click(); await wait(p, 600);
    await p.keyboard.type("thobe", { delay: 90 }); await wait(p, 1000);
  });
  await clip(browser, "bag-drag-dismiss-mobile", M, async (p) => {
    await p.goto(BASE + THOBE, { waitUntil: "load" }); await wait(p, 900);
    await p.getByRole("button", { name: /^Add to bag$/ }).first().click(); await wait(p, 1500);
    const h = await p.locator("[data-handle]").boundingBox();
    const x = h.x + h.width / 2, y = h.y + h.height / 2;
    await p.mouse.move(x, y); await p.mouse.down();
    for (let i = 1; i <= 8; i++) { await p.mouse.move(x, y + i * 12); await wait(p, 28); }
    await wait(p, 250);
    await p.screenshot({ path: path.join(OUT, "frame-bag-mid-drag.png") });
    await p.mouse.up(); await wait(p, 700); // under the threshold: springs back
    for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y + i * 24); await wait(p, 16); }
    await p.mouse.up(); await wait(p, 900); // past it: leaves, backdrop gone
  });
  await browser.close();
})();
