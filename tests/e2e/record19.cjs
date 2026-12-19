/* npm run e2e:record19 : Part 3 clips + filmstrips into docs/part3/ (override with E2E_OUT). Needs the production build on :3100. */
const fs = require("fs");
const path = require("path");
const { BASE, THOBE, launch } = require("./lib.cjs");

const OUT = path.resolve(__dirname, "../../", process.env.E2E_OUT || "docs/part3");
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
const storyTop = (p) => p.evaluate(() => { const s = [...document.querySelectorAll("section")].find((x) => x.textContent.includes("Deen-driven")); return s ? s.getBoundingClientRect().top + scrollY : 0; });

(async () => {
  const browser = await launch();
  const D = { width: 1280, height: 720 }, M = { width: 390, height: 844 };

  await clip(browser, "home-scroll-desktop", D, async (p) => {
    await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 1800);
    for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, 130); await wait(p, 160); }
    await wait(p, 800);
  });
  await clip(browser, "home-scroll-mobile", M, async (p) => {
    await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 1800);
    for (let i = 0; i < 16; i++) { await p.evaluate(() => scrollBy({ top: 110, behavior: "instant" })); await wait(p, 130); }
    await wait(p, 600);
  });
  await clip(browser, "pdp-buy-bar-mobile", M, async (p) => {
    await p.goto(BASE + THOBE, { waitUntil: "load" }); await wait(p, 1200);
    for (let i = 0; i < 8; i++) { await p.evaluate(() => scrollBy({ top: 180, behavior: "instant" })); await wait(p, 160); }
    await wait(p, 500);
    await p.getByRole("button", { name: /^Add to bag$/ }).last().click().catch(() => {}); await wait(p, 1400);
  });

  // Filmstrip: the statement's word reveal as it scrolls through the viewport (judge the progression frame by frame)
  const ctx = await browser.newContext({ viewport: M, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.goto(BASE + "/", { waitUntil: "load" }); await wait(p, 1500);
  const y = await storyTop(p);
  const shots = [];
  for (const off of [-760, -620, -480, -340, -200, -80]) {
    await p.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), Math.max(0, y + off)); await wait(p, 350);
    shots.push(await p.screenshot({ type: "jpeg", quality: 60 }));
  }
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 390 * 6, height: 844 } });
  const q = await c2.newPage();
  await q.setContent(`<body style="margin:0;background:#222;display:flex">${shots.map((b) => `<img style="width:390px;height:844px;border-right:2px solid #222" src="data:image/jpeg;base64,${b.toString("base64")}">`).join("")}</body>`);
  await q.screenshot({ path: path.join(OUT, "filmstrip-statement-reveal.jpg"), type: "jpeg", quality: 70 });
  await c2.close();
  console.log("filmstrip");
  await browser.close();
})();
