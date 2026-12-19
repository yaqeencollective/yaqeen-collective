/* npm run e2e:record17 : Step 17 clips into docs/step17/ (override with E2E_OUT). Needs the production build on :3100. */
const fs = require("fs");
const path = require("path");
const { BASE, THOBE, launch } = require("./lib.cjs");

const OUT = path.resolve(__dirname, "../../", process.env.E2E_OUT || "docs/step17");
fs.mkdirSync(OUT, { recursive: true });
const wait = (p, ms) => p.waitForTimeout(ms);
async function clip(browser, name, vp, run) {
  const dir = path.join(OUT, ".tmp-" + name);
  const touch = vp.width < 600;
  const ctx = await browser.newContext({ viewport: vp, isMobile: touch, hasTouch: touch, recordVideo: { dir, size: vp } });
  const page = await ctx.newPage();
  await run(page);
  const video = page.video();
  await ctx.close();
  fs.renameSync(await video.path(), path.join(OUT, name + ".webm"));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("recorded", name);
}

(async () => {
  const browser = await launch();
  const D = { width: 1280, height: 720 }, M = { width: 390, height: 844 };

  await clip(browser, "product-click-and-return", D, async (p) => {
    await p.goto(BASE + "/collections/signature-shemaghs", { waitUntil: "load" }); await wait(p, 900);
    await p.mouse.wheel(0, 360); await wait(p, 700);
    await p.locator("article a").nth(2).click(); await wait(p, 1800);
    await p.goBack(); await wait(p, 1400);
  });
  await clip(browser, "cursor-across-imagery", D, async (p) => {
    await p.goto(BASE + "/shop", { waitUntil: "load" }); await wait(p, 1000);
    const bb = await p.locator("article a").first().boundingBox();
    await p.mouse.move(bb.x + 20, bb.y + 20); await wait(p, 300);
    await p.mouse.move(bb.x + bb.width - 20, bb.y + bb.height - 20, { steps: 40 }); await wait(p, 500);
    await p.mouse.move(bb.x + bb.width + 260, bb.y + 40, { steps: 25 }); await wait(p, 300);
    await p.mouse.move(bb.x + bb.width + 300, bb.y + bb.height - 30, { steps: 25 }); await wait(p, 600);
    await p.goto(BASE + "/products/al-mukallah-royal-black", { waitUntil: "load" }); await wait(p, 1500);
    await p.mouse.move(320, 200); await p.mouse.move(520, 420, { steps: 40 }); await wait(p, 800);
  });
  await clip(browser, "homepage-scroll", D, async (p) => {
    await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 2400);
    for (let i = 0; i < 7; i++) { await p.mouse.wheel(0, 420); await wait(p, 700); }
  });
  await clip(browser, "collection-filter-change", D, async (p) => {
    await p.goto(BASE + "/shop", { waitUntil: "load" }); await wait(p, 1200);
    const tabs = p.getByRole("tab");
    for (const i of [3, 2, 1, 0]) { await tabs.nth(i).click(); await wait(p, 1100); }
  });
  await clip(browser, "variant-selection", D, async (p) => {
    await p.goto(BASE + "/products/al-mukallah-royal-black", { waitUntil: "load" }); await wait(p, 1300);
    const sw = p.locator('a[aria-label][href^="/products/"]');
    const n = await sw.count();
    for (let i = 0; i < Math.min(n, 3); i++) { await sw.nth(i).click(); await wait(p, 1300); }
    await p.goto(BASE + THOBE, { waitUntil: "load" }); await wait(p, 1000);
    const sizes = p.locator("fieldset button[aria-pressed]");
    for (const i of [1, 3, 2]) { await sizes.nth(i).click(); await wait(p, 500); }
  });
  await clip(browser, "bag-mobile", M, async (p) => {
    await p.goto(BASE + THOBE, { waitUntil: "load" }); await wait(p, 1000);
    await p.getByRole("button", { name: /^Add to bag$/ }).first().click(); await wait(p, 1500);
    await p.getByRole("button", { name: "Increase quantity" }).first().click(); await wait(p, 700);
    const h = await p.locator("[data-handle]").boundingBox();
    const x = h.x + h.width / 2, y = h.y + h.height / 2;
    await p.mouse.move(x, y); await p.mouse.down();
    for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y + i * 24); await wait(p, 16); }
    await p.mouse.up(); await wait(p, 900);
  });
  await clip(browser, "mobile-navigation", M, async (p) => {
    await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 1800);
    await p.getByRole("button", { name: "Open menu" }).click(); await wait(p, 1200);
    await p.getByRole("link", { name: /^Shemaghs/ }).first().click(); await wait(p, 1500);
    await p.mouse.wheel(0, 500); await wait(p, 600);
    await p.locator("article a").nth(1).click(); await wait(p, 1800);
    await p.goBack(); await wait(p, 1200);
  });
  await browser.close();
})();
