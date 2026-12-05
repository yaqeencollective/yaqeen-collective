/* axe-core on every route at three representative widths, plus each overlay state. */
const fs = require("fs");
const path = require("path");
const { VIEWPORTS, ROUTES, THOBE, check, open, go } = require("./lib.cjs");

const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

async function scan(page) {
  await page.addScriptTag({ content: axeSrc });
  return page.evaluate((tags) => axe.run(document, { runOnly: { type: "tag", values: tags } }), TAGS);
}
const fmt = (res) => res.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].target.join(" ").slice(0, 60)}`).join(" | ");

module.exports = async function a11y(browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[3], VIEWPORTS[5]]) {
    const S = `a11y ${vp.name}`;
    const { ctx, page } = await open(browser, vp);
    const bad = [];
    for (const r of ROUTES) {
      await go(page, r, r === "/" ? 2400 : 500); // let the hero entrance finish: axe must read the settled colours, not a mid-fade frame
      const res = await scan(page);
      if (res.violations.length) bad.push(`${r} -> ${fmt(res)}`);
    }
    check(S, `axe: 0 violations across ${ROUTES.length} routes`, bad.length === 0, bad.slice(0, 3).join(" ;; "));

    // overlay states
    const states = [];
    const probe = async (label, open_, close_) => {
      await open_();
      await page.waitForTimeout(900); // staggered items finish fading in; axe must read settled colours
      const res = await scan(page);
      if (res.violations.length) states.push(`${label} -> ${fmt(res)}`);
      await close_();
      await page.waitForTimeout(400);
    };
    await go(page, "/", 600);
    await probe("search", () => page.getByRole("button", { name: "Search" }).click(), () => page.keyboard.press("Escape"));
    if (!vp.mobile && vp.width < 1024) await probe("menu", () => page.getByRole("button", { name: "Open menu" }).click(), () => page.keyboard.press("Escape"));
    if (vp.width < 1024) await probe("menu", () => page.getByRole("button", { name: "Open menu" }).click(), () => page.keyboard.press("Escape"));
    await go(page, THOBE, 600);
    await probe("bag (with item)", async () => { await page.getByRole("button", { name: /^Add to bag$/ }).first().click(); }, () => page.keyboard.press("Escape"));
    await probe("viewer", () => page.locator(vp.width >= 768 ? "#pgd-0" : "#pg-0").click(), () => page.keyboard.press("Escape"));
    await go(page, "/shop", 600);
    if (vp.width >= 640) await probe("sort menu", () => page.getByRole("button", { name: /^Sort/ }).click(), () => page.keyboard.press("Escape"));
    check(S, "axe: 0 violations in overlay states", states.length === 0, states.slice(0, 3).join(" ;; "));
    await ctx.close();
  }
};
