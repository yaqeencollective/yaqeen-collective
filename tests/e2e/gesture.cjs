/* Step 16 (motion finale) targeted checks: bag sheet gestures + accessible alternative, magnetic pull, hero timing. */
const { VIEWPORTS, THOBE, check, open, go, dialogs } = require("./lib.cjs");

const addAndOpen = async (page) => {
  await go(page, THOBE, 600);
  await page.getByRole("button", { name: /^Add to bag$/ }).first().click();
  await page.waitForTimeout(800);
};
const handleBox = (page) => page.locator("[data-handle]").boundingBox();
const state = (page) => page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const ov = document.querySelector(".ov-fade");
  return { open: !!dlg, translate: dlg ? getComputedStyle(dlg).translate : null, inlineT: dlg ? dlg.style.translate : null, ovOpacity: ov ? Number(getComputedStyle(ov).opacity) : null };
});
async function drag(page, dy, steps, stepMs) {
  const b = await handleBox(page);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= steps; i++) { await page.mouse.move(x, y + (dy * i) / steps); if (stepMs) await page.waitForTimeout(stepMs); }
  return { x, y: y + dy };
}

module.exports = async function gesture(browser) {
  const vp = VIEWPORTS[1]; // 390 phone
  const S = `gesture ${vp.name}`;
  const { ctx, page, errors } = await open(browser, vp);
  await addAndOpen(page);

  // 1. slow drag: sheet follows the finger, backdrop lets go, release past the threshold dismisses
  await drag(page, 190, 12, 16);
  const mid = await state(page);
  check(S, "drag: sheet follows the finger", mid.inlineT && parseFloat(mid.inlineT.split(" ")[1]) > 150, mid.inlineT);
  check(S, "drag: backdrop fades with the sheet", mid.ovOpacity !== null && mid.ovOpacity < 0.85, String(mid.ovOpacity));
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 1500 }).catch(() => {});
  check(S, "drag: release past threshold dismisses", (await dialogs(page)) === 0);
  await page.waitForTimeout(300);

  // 2. short slow drag springs back and stays open, with nothing left inline
  await page.getByRole("button", { name: /Open bag/ }).click();
  await page.waitForTimeout(700);
  await drag(page, 36, 6, 40);
  await page.mouse.up();
  await page.waitForTimeout(700);
  let s = await state(page);
  check(S, "short drag: springs back, bag stays open", s.open && (s.inlineT === "" || s.inlineT === null) && (s.translate === "none" || s.translate === "0px"), JSON.stringify(s));
  check(S, "short drag: backdrop restored", s.ovOpacity === 1, String(s.ovOpacity));

  // 3. quick flick of modest distance dismisses (velocity, not distance)
  await drag(page, 70, 3, 0);
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 1500 }).catch(() => {});
  check(S, "flick: fast short swipe dismisses", (await dialogs(page)) === 0);
  await page.waitForTimeout(300);

  // 4. accessible alternatives: tap on the handle, keyboard on the handle, tap on the X, Escape
  await page.getByRole("button", { name: /Open bag/ }).click();
  await page.waitForTimeout(700);
  const hb = await handleBox(page);
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 1500 }).catch(() => {});
  check(S, "handle: tap closes", (await dialogs(page)) === 0);
  await page.waitForTimeout(300);

  await page.getByRole("button", { name: /Open bag/ }).click();
  await page.waitForTimeout(700);
  await page.locator("[data-handle]").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 1500 }).catch(() => {});
  check(S, "handle: keyboard Enter closes (named 'Dismiss bag')", (await dialogs(page)) === 0);
  await page.waitForTimeout(300);

  await page.getByRole("button", { name: /Open bag/ }).click();
  await page.waitForTimeout(700);
  const xb = await page.getByRole("button", { name: "Close bag" }).boundingBox();
  await page.touchscreen.tap(xb.x + xb.width / 2, xb.y + xb.height / 2);
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 1500 }).catch(() => {});
  check(S, "close button: a touch tap still closes (not swallowed by the drag area)", (await dialogs(page)) === 0);
  check(S, "focus returns to the bag button", (await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "")).startsWith("Open bag"));
  await page.waitForTimeout(300);

  // 5. interruption: dismiss by drag, reopen while it is still leaving
  await page.getByRole("button", { name: /Open bag/ }).click();
  await page.waitForTimeout(700);
  await drag(page, 200, 4, 0);
  await page.mouse.up();
  await page.waitForTimeout(60);
  await page.getByRole("button", { name: /Open bag/ }).click({ force: true }).catch(() => {});
  await page.waitForTimeout(800);
  s = await state(page);
  check(S, "interrupt: reopening mid-exit settles open, clean, backdrop restored", s.open && s.ovOpacity === 1 && (s.translate === "none" || s.translate === "0px"), JSON.stringify(s));
  check(S, "no console errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();

  // Desktop: magnetic pull only for a fine pointer; hero headline readable fast
  {
    const d = VIEWPORTS[5];
    const D = `gesture ${d.name}`;
    const { ctx: c2, page: p2 } = await open(browser, d);
    await p2.goto("http://localhost:3100/", { waitUntil: "commit" });
    await p2.locator("h1").first().waitFor({ state: "visible" });
    await p2.waitForTimeout(1150);
    const lines = await p2.evaluate(() => [...document.querySelectorAll("h1 span span span")].map((e) => getComputedStyle(e).transform));
    check(D, "hero: every headline word is in place by 1.15s", lines.length > 0 && lines.every((t) => t === "none" || Math.abs(parseFloat(t.split(",")[5]) || 0) < 1), lines.join(" ; "));
    await p2.waitForTimeout(1400);
    const cta = p2.getByRole("link", { name: /Shop the collection/ }).first();
    const b = await cta.boundingBox();
    await p2.mouse.move(b.x + b.width - 6, b.y + b.height / 2, { steps: 4 });
    await p2.waitForTimeout(300);
    const t = await p2.evaluate(() => getComputedStyle([...document.querySelectorAll("a")].find((a) => /Shop the collection/.test(a.textContent)).closest(".magnet")).translate);
    const dx = parseFloat(t) || 0;
    check(D, "magnet: hero CTA drifts toward the pointer (capped at 5px)", dx > 0.5 && dx <= 5.01, t);
    await p2.mouse.move(5, 5);
    await p2.waitForTimeout(600);
    const back = await p2.evaluate(() => getComputedStyle([...document.querySelectorAll("a")].find((a) => /Shop the collection/.test(a.textContent)).closest(".magnet")).translate);
    check(D, "magnet: settles back when the pointer leaves", back === "none" || back === "0px" || back === "0px 0px", back);
    await c2.close();
  }
  {
    const m = VIEWPORTS[1];
    const { ctx: c3, page: p3 } = await open(browser, m);
    await go(p3, "/", 2600);
    await p3.touchscreen.tap(200, 20);
    const t = await p3.evaluate(() => getComputedStyle(document.querySelector(".magnet")).translate);
    check(`gesture ${m.name}`, "magnet: never active on touch", t === "none" || t === "0px" || t === "0px 0px", t);
    await c3.close();
  }
};
