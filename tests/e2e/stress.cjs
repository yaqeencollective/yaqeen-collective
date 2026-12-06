/* Part 2 / Step 16: break-ui stress suite.
 *   content      isolated fixture build (E2E_STRESS_BASE, default :3101): long names, missing images/copy, 1 vs 12 photos, sold out, unavailable sizes,
 *                empty/large collections, huge prices, long reviews; at 375/390/768/1440
 *   bag          real catalogue (E2E_BASE): many lines, totals vs storage, delivery progress, repeated add, remove under animation, scroll in bag, checkout API honesty
 *   interaction  rapid navigation, quick product clicks, interrupted transitions, search/menu/zoom/resize abuse, cursor storms, repeated gallery swipes
 *   failures     failed images, failed/slow/invalid form requests, honest errors (never a false success)
 *   compat       no View Transitions fallback, mobile landscape, larger text, extra desktop widths, keyboard
 * Only synthetic fixtures and the reserved fake email playwright-test@example.invalid are used. */
const { BASE, VIEWPORTS, THOBE, check, open } = require("./lib.cjs");
const site = require("../../data/site.json");

const STRESS = process.env.E2E_STRESS_BASE || "http://localhost:3101";
const on = (base) => async (page, route, wait = 500) => { await page.goto(base + route, { waitUntil: "load" }); await page.waitForTimeout(wait); };
const goS = on(STRESS), goB = on(BASE);
const dialogs = (page) => page.locator('[role="dialog"]').count();
const bagItems = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("yaqeen-bag-v2") || "[]"));
const money = (n) => `£${n.toFixed(2)}`;
const overflowX = (page) => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));

/* ---------- content edge cases (fixture build) ---------- */
async function content(browser) {
  const widths = [VIEWPORTS[0], VIEWPORTS[1], VIEWPORTS[3], VIEWPORTS[5]];
  const routes = ["/products/fx-long-name", "/products/fx-no-image", "/products/fx-no-copy", "/products/fx-one-photo", "/products/fx-many-photos", "/products/fx-out-of-stock", "/products/fx-partial-sizes", "/products/fx-two-options", "/products/fx-long-price", "/collections/fx-empty", "/collections/fx-edge", "/collections/fx-large", "/shop", "/"];
  const reachable = await fetch(STRESS + "/shop").then((r) => r.ok).catch(() => false);
  if (!reachable) { check("stress content", "fixture build reachable", false, `start it first: see tests/fixtures/stress-catalogue.cjs (${STRESS})`); return; }
  for (const vp of widths) {
    const S = `stress content ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    const bad = [];
    for (const r of routes) {
      await goS(page, r, 450);
      const m = await page.evaluate(() => {
        const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc && getComputedStyle(i).display !== "none").length;
        const clipped = [...document.querySelectorAll("h1, h2, [data-price], .tabular")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").length;
        const junk = /undefined|\[object|NaN|null\b/.test(document.body.innerText);
        return { broken, clipped, junk, over: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
      });
      if (m.over > 1 || m.broken || m.clipped || m.junk) bad.push(`${r}: ${JSON.stringify(m)}`);
    }
    check(S, `${routes.length} edge routes: no horizontal overflow, broken images, clipped text or "undefined/NaN" leaks`, bad.length === 0, bad.join(" | "));

    // long name / price / reviews
    await goS(page, "/products/fx-long-name", 500);
    check(S, "long name wraps inside the column and the buy button stays reachable", (await page.locator("h1").evaluate((h) => h.scrollWidth <= h.clientWidth + 1)) && (await page.getByRole("button", { name: /^Add to bag$/ }).first().isVisible()));
    const rev = await page.locator("#reviews").count();
    if (rev) check(S, "long review text and long reviewer name stay inside the page", await page.locator("#reviews").evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await goS(page, "/products/fx-long-price", 450);
    check(S, "a 1,234,567.89 price is shown whole", /1,234,567\.89/.test(await page.locator("main").innerText()));

    // missing image / copy
    await goS(page, "/products/fx-no-image", 450);
    const g = await page.evaluate(() => { const m = document.querySelector("main"); return { h1: !!m.querySelector("h1"), cta: [...m.querySelectorAll("button")].some((b) => /add to bag/i.test(b.textContent)), h: m.getBoundingClientRect().height }; });
    check(S, "no photograph: page still has title, buy button and a composed gallery area", g.h1 && g.cta && g.h > 500, JSON.stringify(g));
    await goS(page, "/products/fx-no-copy", 450);
    check(S, "no description, specs or highlights: no empty headings or stray labels", !(await page.locator("main").innerText()).match(/\n\s*Details\s*\n\s*\n/), "");

    // gallery: genuinely one image vs twelve, never padded or duplicated
    await goS(page, "/products/fx-one-photo", 450);
    const one = await page.evaluate(() => ({ slides: document.querySelectorAll('[aria-roledescription="slide"]').length, dots: document.querySelectorAll('[role="tab"][aria-label^="Go to"], [data-gallery-dot]').length }));
    check(S, "one photograph: exactly one slide, no pagination", one.slides <= 1 && one.dots === 0, JSON.stringify(one));
    await goS(page, "/products/fx-many-photos", 450);
    const many = await page.evaluate(() => { const srcs = [...document.querySelectorAll('[aria-roledescription="slide"] img')].map((i) => i.getAttribute("src")); return { slides: document.querySelectorAll('[aria-roledescription="slide"]').length, unique: new Set(srcs).size, n: srcs.length }; });
    check(S, "twelve photographs: twelve distinct slides", many.slides === 12 && many.unique === many.n, JSON.stringify(many));

    // availability
    await goS(page, "/products/fx-out-of-stock", 450);
    const soldBtn = page.getByRole("button", { name: /^Sold out$/ }).first();
    check(S, "sold out: button says Sold out and is disabled", (await soldBtn.count()) > 0 && (await soldBtn.isDisabled()));
    await goS(page, "/products/fx-partial-sizes", 450);
    const pills = page.locator("fieldset button[aria-pressed]");
    const states = await pills.evaluateAll((els) => els.map((e) => ({ t: e.textContent.trim(), sold: /sold out/i.test(e.textContent) })));
    check(S, "5 sizes, the unavailable ones are labelled sold out for everyone (screen readers included)", states.length === 5 && states.filter((x) => x.sold).length === 2, JSON.stringify(states));
    const soldIdx = states.findIndex((x) => x.sold);
    await pills.nth(soldIdx).click(); await page.waitForTimeout(250);
    const cta = page.getByRole("button", { name: /^(Sold out|Add to bag)$/ }).first();
    check(S, "choosing a sold-out size turns the buy button into a disabled Sold out", /Sold out/.test(await cta.innerText()) && (await cta.isDisabled()));
    await cta.click({ force: true, timeout: 500 }).catch(() => {}); await page.waitForTimeout(300);
    check(S, "a sold-out size can never reach the bag", (await bagItems(page)).length === 0 && (await dialogs(page)) === 0);
    const okIdx = states.findIndex((x) => !x.sold);
    await pills.nth(okIdx).click(); await page.waitForTimeout(250);
    check(S, "choosing an available size restores a working Add to bag", await page.getByRole("button", { name: /^Add to bag$/ }).first().isEnabled());
    await goS(page, "/products/fx-two-options", 450);
    const opt = page.locator("fieldset button[aria-pressed]");
    for (let i = 0; i < Math.min(await opt.count(), 8); i++) await opt.nth(i).click({ force: true, timeout: 500 }).catch(() => {});
    await page.waitForTimeout(300);
    const lbl = await page.locator("main button").evaluateAll((bs) => bs.map((b) => b.textContent.trim()).filter((t) => /^(Add to bag|Sold out|Added)$/.test(t)));
    check(S, "two options: any combination leaves a coherent buy button", lbl.length >= 1);

    // collections
    await goS(page, "/collections/fx-empty", 450);
    check(S, "empty collection: composed message, no empty grid", /Nothing here yet/.test(await page.locator("main").innerText()));
    // large collection: 60 cards, layout shift during load + scroll
    await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); });
    await goS(page, "/collections/fx-large", 600);
    for (let y = 0; y < 8000; y += 900) { await page.mouse.wheel(0, 900); await page.waitForTimeout(60); }
    const cards = await page.locator("article").count();
    const cls = await page.evaluate(() => window.__cls);
    check(S, "large collection: all 60 pieces render and layout stays stable (CLS <= 0.1)", cards >= 60 && cls <= 0.1, `${cards} cards, CLS ${cls.toFixed(3)}`);
    if (vp.mobile) {
      await goS(page, "/products/fx-long-name", 450);
      const h = await page.getByRole("button", { name: /^Add to bag$/ }).first().evaluate((b) => b.getBoundingClientRect().height);
      check(S, "touch target: buy button at least 44px tall", h >= 44, String(h));
    }
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }

  // repeated swipes through twelve photographs (phone), then zoom opened and dismissed repeatedly
  {
    const S = "stress gallery 390";
    const { ctx, page, errors } = await open(browser, VIEWPORTS[1]);
    await goS(page, "/products/fx-many-photos", 700);
    const region = page.locator('[role="region"][aria-roledescription="carousel"]').first();
    const bb = await region.boundingBox();
    const cx = bb.x + bb.width / 2, cy = bb.y + Math.min(bb.height / 2, 300);
    const swipe = async (dx, steps = 6) => { await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 1; i <= steps; i++) await page.mouse.move(cx + (dx * i) / steps, cy); await page.mouse.up(); };
    for (let i = 0; i < 15; i++) { await swipe(-bb.width * 0.55); if (i % 3 === 0) await page.waitForTimeout(40); }
    // settled = the first slide has not moved for four consecutive 150ms samples (momentum and bounce-back finished)
    const settle = async () => { let last = null, same = 0; for (let i = 0; i < 40 && same < 4; i++) { const x = await page.evaluate(() => Math.round(document.querySelector('[aria-roledescription="slide"]').getBoundingClientRect().left * 10)); same = x === last ? same + 1 : 0; last = x; await page.waitForTimeout(150); } };
    await settle();
    const pos = await page.evaluate(() => { const el = document.querySelector('[role="region"][aria-roledescription="carousel"]'); const slides = [...document.querySelectorAll('[aria-roledescription="slide"]')]; const r = el.getBoundingClientRect(); const best = slides.map((s, i) => [Math.abs(s.getBoundingClientRect().left - r.left), i]).sort((a, b) => a[0] - b[0])[0]; return { idx: best[1], off: Math.round(best[0]) }; });
    check(S, "15 rapid swipes settle snapped on a single slide (no half-slide)", pos.off <= 3, JSON.stringify(pos));
    for (let i = 0; i < 20; i++) await swipe(bb.width * 0.55, 5);
    await settle();
    const pos2 = await page.evaluate(() => { const slides = [...document.querySelectorAll('[aria-roledescription="slide"]')]; const r = document.querySelector('[role="region"][aria-roledescription="carousel"]').getBoundingClientRect(); const best = slides.map((s, i) => [Math.abs(s.getBoundingClientRect().left - r.left), i]).sort((a, b) => a[0] - b[0])[0]; return { idx: best[1], off: Math.round(best[0]) }; });
    check(S, "swiping back returns to the first photograph, snapped", pos2.idx === 0 && pos2.off <= 3, JSON.stringify(pos2));
    check(S, "page did not scroll sideways or lose its position during swipes", (await overflowX(page)) <= 1);
    // zoom opened and dismissed under abuse
    for (let i = 0; i < 6; i++) {
      await page.locator('[aria-label^="Zoom photo"]').first().click({ timeout: 800 }).catch(() => {});
      await page.waitForTimeout(30 + i * 15);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(20);
    }
    await page.waitForTimeout(700);
    const s = await page.evaluate(() => ({ lock: document.body.style.overflow, pe: document.body.style.pointerEvents }));
    check(S, "zoom opened/closed six times fast: no dialog, scroll and pointer lock released", (await dialogs(page)) === 0 && s.lock !== "hidden" && s.pe !== "none", JSON.stringify(s));
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
}

/* ---------- bag integrity (real catalogue) ---------- */
async function bag(browser) {
  const handles = ["al-mukallah-royal-black", "ar-rawdah", "al-qafsah", "as-sayyani", "ath-thalib", "al-bahiyyah", "an-nur-collection", "white-saudi-thobe-ad-daffa", "masri-banded-kufi-white"];
  const threshold = site.shipping.freeThresholdGBP;
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `stress bag ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    await goB(page, "/", 400);
    await page.getByRole("button", { name: /Open bag/ }).click();
    await page.waitForTimeout(600);
    const emptyText = await page.locator('[role="dialog"]').innerText();
    check(S, "empty bag: friendly empty state, no subtotal or checkout", /Your bag is empty/.test(emptyText) && !/Subtotal/.test(emptyText));
    await page.keyboard.press("Escape"); await page.waitForTimeout(450);

    for (const h of handles) {
      await goB(page, `/products/${h}`, 350);
      await page.getByRole("button", { name: /^Add to bag$/ }).first().click();
      await page.waitForTimeout(350);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(350);
    }
    const items = await bagItems(page);
    check(S, `${handles.length} different products: ${handles.length} separate lines in storage`, items.length === handles.length, String(items.length));
    await page.getByRole("button", { name: /Open bag/ }).click();
    await page.waitForTimeout(700);
    const sumOf = (its) => its.reduce((n, i) => n + Number(i.price.amount) * i.quantity, 0);
    const shownSub = async () => (await page.locator('[role="dialog"]').innerText()).match(/Subtotal\s*£([\d,]+\.\d{2})/)?.[1];
    check(S, "subtotal equals the sum of stored lines", Number((await shownSub())?.replace(",", "")) === Number(sumOf(items).toFixed(2)), `${await shownSub()} vs ${sumOf(items).toFixed(2)}`);
    const dtext = await page.locator('[role="dialog"]').innerText();
    const sub = sumOf(items);
    check(S, "delivery progress reflects the configured threshold", sub >= threshold ? /unlocked free UK delivery/.test(dtext) : dtext.includes(money(threshold - sub)), `${sub} vs ${threshold}`);

    // scroll inside the bag, the page behind must not move
    const y0 = await page.evaluate(() => scrollY);
    const lines = page.locator('[role="dialog"] li');
    const scroller = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const s = [...d.querySelectorAll("*")].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4); return !!s; });
    if (scroller) {
      const box = await lines.first().boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.wheel(0, 600); await page.waitForTimeout(300);
    }
    check(S, "scrolling inside the bag leaves the page behind where it was", (await page.evaluate(() => scrollY)) === y0 && (!vp.mobile || scroller), `scrollable=${scroller}`);

    // rapid quantity changes keep storage, line and subtotal in step
    const plus = page.getByRole("button", { name: "Increase quantity" }).nth(2), minus = page.getByRole("button", { name: "Decrease quantity" }).nth(2);
    for (let i = 0; i < 7; i++) await plus.click({ force: true, noWaitAfter: true }).catch(() => {});
    for (let i = 0; i < 3; i++) await minus.click({ force: true, noWaitAfter: true }).catch(() => {});
    await page.waitForTimeout(700);
    const afterQ = await bagItems(page);
    const lineQ = Number(await lines.nth(2).locator('[aria-live="polite"]').first().innerText());
    check(S, "rapid +7/-3 on one line: line, storage and subtotal agree", lineQ === afterQ[2].quantity && Number((await shownSub()).replace(",", "")) === Number(sumOf(afterQ).toFixed(2)), `${lineQ} ${afterQ[2].quantity}`);

    // remove three lines almost at once, while the others are still animating
    const rm = page.getByRole("button", { name: /^Remove/ });
    await rm.nth(0).click({ noWaitAfter: true }); await page.waitForTimeout(40);
    await rm.nth(0).click({ force: true, noWaitAfter: true, timeout: 500 }).catch(() => {}); await page.waitForTimeout(40);
    await rm.nth(0).click({ force: true, noWaitAfter: true, timeout: 500 }).catch(() => {});
    await page.waitForTimeout(900);
    const afterR = await bagItems(page);
    const domLines = await lines.count();
    check(S, "three removals under animation: exactly three gone, DOM matches storage, subtotal right", afterR.length === handles.length - 3 && domLines === afterR.length && Number((await shownSub()).replace(",", "")) === Number(sumOf(afterR).toFixed(2)), `${afterR.length} stored, ${domLines} shown`);

    // close and reopen immediately: nothing lost or duplicated
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.getByRole("button", { name: /Open bag/ }).click(); await page.waitForTimeout(700);
    check(S, "close then instant reopen shows the same lines", (await lines.count()) === afterR.length);
    await page.keyboard.press("Escape"); await page.waitForTimeout(450);
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(500);
    check(S, "bag survives a reload with identical content", JSON.stringify((await bagItems(page)).map((i) => [i.variantId, i.quantity])) === JSON.stringify(afterR.map((i) => [i.variantId, i.quantity])));

    // repeated add on one product: quantity climbs to the cap, never beyond, never duplicates the line
    await goB(page, `/products/${handles[0]}`, 400);
    const before = (await bagItems(page)).find((i) => i.productHandle === handles[0])?.quantity ?? 0;
    for (let i = 0; i < 14; i++) await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^Add to bag$|^Added$/.test(b.textContent.trim()))?.click());
    await page.waitForTimeout(600);
    const lineFor = (await bagItems(page)).filter((i) => i.productHandle === handles[0]);
    check(S, "14 rapid add-to-bag clicks: one line, quantity capped at 10", lineFor.length === 1 && lineFor[0].quantity === 10, `${before} -> ${JSON.stringify(lineFor.map((l) => l.quantity))}`);
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }

  // checkout API honesty (payments are not connected: it must say so, and never trust the browser)
  {
    const S = "stress checkout api";
    const post = (body) => fetch(BASE + "/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
    const unknown = await post({ items: [{ variantId: "does-not-exist", quantity: 1 }] });
    check(S, "unknown variant is a 400 (validated before payments are consulted), never a payment URL", unknown.status === 400 && !(await unknown.clone().text()).includes("checkout.stripe.com"), String(unknown.status));
    const junk = await post("not json");
    check(S, "malformed body is a 400, not a crash", junk.status === 400, String(junk.status));
    const empty = await post({ items: [] });
    check(S, "empty bag is a 400", empty.status === 400, String(empty.status));
    const live = await post({ items: [{ variantId: "local-variant-53372980658509", quantity: 99, price: "0.01" }] });
    const body = await live.json().catch(() => ({}));
    check(S, "payments not connected: honest 503 message, no URL, quantity/price from the browser ignored", live.status === 503 && !body.url && typeof body.error === "string" && body.error.length > 10, `${live.status} ${JSON.stringify(body).slice(0, 120)}`);
  }
}

/* ---------- interaction abuse (real catalogue) ---------- */
async function interaction(browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `stress interaction ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    const handleOf = (u) => new URL(u).pathname;
    // quick product clicks: the last intent wins and the page matches the URL
    await goB(page, "/shop", 700);
    const hrefs = await page.locator("article a[href^='/products/']").evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href")))]);
    await page.locator(`article a[href='${hrefs[1]}']`).first().click({ noWaitAfter: true });
    await page.waitForTimeout(45);
    await page.locator(`article a[href='${hrefs[3]}']`).first().click({ force: true, noWaitAfter: true, timeout: 600 }).catch(() => {});
    await page.waitForTimeout(1500);
    const afterTwo = handleOf(page.url());
    const h1 = await page.locator("h1").first().innerText();
    check(S, "two product clicks 45ms apart: the page shown belongs to the URL", /\/products\//.test(afterTwo) && h1.length > 2, `${afterTwo} / ${h1}`);

    // return during the product transition
    await goB(page, "/collections/signature-shemaghs", 700);
    await page.mouse.wheel(0, 380); await page.waitForTimeout(500);
    const target = page.locator("article a").nth(2);
    await target.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); // the click itself must not move the page: the saved place is where the shopper really was
    const y = await page.evaluate(() => scrollY);
    await target.click({ noWaitAfter: true });
    await page.waitForTimeout(110);
    await page.goBack();
    await page.waitForURL(/\/collections\//); await page.waitForTimeout(900);
    const y2 = await page.evaluate(() => scrollY);
    const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && !(a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest("video"))).length);
    check(S, "back during a product transition: collection restored at its scroll position, nothing left running", Math.abs(y2 - y) < 6 && anims <= 2, `y ${y} -> ${y2}, ${anims} animations`);

    // hammer navigation through header links
    await goB(page, "/", 800);
    // 130ms apart: while a View Transition is painting (about 100ms) the browser itself routes pointer events to the root, so faster synthetic clicks never reach the page
    const links = vp.width >= 1024 ? ["Shop", "Shemaghs", "Thobes", "Kufis", "Shop", "Thobes"] : null;
    if (links) {
      // Programmatic clicks 70ms apart exercise the router's last-intent-wins rule. (Real pointer taps on the header are
      // ignored for the ~300ms a View Transition paints, because the header is its own captured group: a browser rule, see DESIGN.md 13.)
      for (const l of links) { await page.locator("header").getByRole("link", { name: l, exact: true }).first().evaluate((a) => a.click()); await page.waitForTimeout(70); }
      await page.waitForTimeout(1500);
      check(S, "six header links clicked 70ms apart: lands on the last one", /\/collections\/saudi-thobes$/.test(handleOf(page.url())), page.url());
    } else {
      for (let k = 0; k < 4; k++) { await page.getByRole("button", { name: "Open menu" }).click({ timeout: 800 }).catch(() => {}); await page.waitForTimeout(50); await page.keyboard.press("Escape"); await page.waitForTimeout(40); }
      await page.getByRole("button", { name: "Open menu" }).click(); await page.waitForTimeout(500);
      await page.getByRole("link", { name: /^Thobes/ }).first().click({ noWaitAfter: true }).catch(() => {});
      await page.waitForTimeout(1500);
      check(S, "menu opened and closed fast, then a link: lands correctly with the menu gone", /saudi-thobes$/.test(handleOf(page.url())) && (await dialogs(page)) === 0, page.url());
    }

    // content stays tappable while a View Transition paints (::view-transition has pointer-events: none)
    if (!vp.mobile) {
      await goB(page, "/", 700);
      await page.locator("header").getByRole("link", { name: "Shop", exact: true }).first().click({ noWaitAfter: true });
      const hits = [];
      for (let i = 0; i < 12; i++) { hits.push(await page.evaluate(() => ({ vt: document.getAnimations().some((a) => String(a.effect?.pseudoElement || "").includes("view-transition")), el: document.elementFromPoint(innerWidth / 2, innerHeight * 0.7)?.tagName }))); await page.waitForTimeout(60); }
      const during = hits.filter((h) => h.vt);
      check(S, "while a page transition paints, content under the pointer is the page, not a dead overlay", during.length === 0 || during.every((h) => h.el !== "HTML"), JSON.stringify(during.slice(0, 3)));
      await page.waitForTimeout(800);
    }

    // search dismissed while results load, then reused
    await goB(page, "/", 500);
    for (let i = 0; i < 4; i++) { await page.getByRole("button", { name: "Search" }).click(); await page.keyboard.type("tho", { delay: 15 }); await page.keyboard.press("Escape"); await page.waitForTimeout(30); }
    await page.waitForTimeout(500);
    const focusOk = await page.evaluate(() => /search/i.test(document.activeElement?.getAttribute("aria-label") || ""));
    check(S, "search typed then dismissed instantly (x4): closed, focus back on the trigger", (await dialogs(page)) === 0 && focusOk);
    await page.getByRole("button", { name: "Search" }).click(); await page.keyboard.type("kufi", { delay: 25 }); await page.waitForTimeout(500);
    let opts = 0; for (let i = 0; i < 12 && !opts; i++) { opts = await page.locator('[role="option"]').count(); if (!opts) await page.waitForTimeout(150); }
    check(S, "search still works afterwards", opts > 0, (await page.locator('[role="dialog"]').innerText().catch(() => "no dialog")).slice(0, 120));
    await page.keyboard.press("Escape"); await page.waitForTimeout(450);

    // pointer storm across the grid (desktop): the drift lets go everywhere afterwards
    if (!vp.mobile) {
      await goB(page, "/shop", 800);
      for (let i = 0; i < 70; i++) await page.mouse.move(60 + ((i * 97) % 1300), 160 + ((i * 53) % 640), { steps: 2 });
      await page.mouse.move(2, 2, { steps: 5 }); await page.waitForTimeout(900);
      const stuck = await page.evaluate(() => [...document.querySelectorAll(".pan")].filter((p) => p.dataset.live === "true" || (getComputedStyle(p).translate !== "none" && getComputedStyle(p).translate !== "0px")).length);
      const flipStuck = await page.evaluate(() => [...document.querySelectorAll("[data-flip]")].filter((e) => e.getAnimations().length).length);
      check(S, "70 fast pointer moves across the grid: no image left displaced, no stuck animation", stuck === 0 && flipStuck === 0, `${stuck} displaced, ${flipStuck} animating`);
    }

    // resize mid-interaction with the bag open
    await goB(page, THOBE, 500);
    await page.getByRole("button", { name: /^Add to bag$/ }).first().click(); await page.waitForTimeout(700);
    await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(400);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
    const stillOpen = await dialogs(page);
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    const lock = await page.evaluate(() => ({ o: document.body.style.overflow, pe: document.body.style.pointerEvents }));
    check(S, "bag open while the viewport changes 390 -> 1440 -> 390: stays coherent, closes, releases locks, no overflow", stillOpen === 1 && (await dialogs(page)) === 0 && lock.o !== "hidden" && lock.pe !== "none" && (await overflowX(page)) <= 1, JSON.stringify({ stillOpen, lock }));
    await page.setViewportSize({ width: vp.width, height: vp.height });
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
}

/* ---------- pinned buy bar: hidden below the screen, then pinned to its bottom edge (regression: a filled transform animation on an ancestor re-parented it) ---------- */
async function pinnedBar(browser) {
  for (const vp of [VIEWPORTS[0], VIEWPORTS[1], VIEWPORTS[2]]) {
    const S = `stress pinned bar ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    for (const route of [THOBE, "/products/al-mukallah-royal-black", "/products/portable-pocket-prayer-mat"]) {
      await goB(page, route, 1800);
      const m = () => page.evaluate(() => { const bar = [...document.querySelectorAll("div.fixed")].find((d) => d.querySelector("button") && /Add to bag|Sold out/.test(d.textContent) && d.className.includes("bottom-0")); const r = bar.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, hiddenCls: bar.className.includes("translate-y-full"), parent: (() => { for (let e = bar.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e); if ((c.transform !== "none" || c.filter !== "none" || c.willChange.includes("transform") || c.contain.includes("layout")) && e !== document.documentElement) return e.tagName + "." + String(e.className).slice(0, 30); } return null; })() }; });
      const at0 = await m();
      check(S, `${route}: at rest no ancestor re-parents the fixed bar, and it is fully below the screen`, at0.parent === null && at0.top >= at0.vh - 1, JSON.stringify(at0));
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight * 0.5, behavior: "instant" })); await page.waitForTimeout(900);
      const mid = await m();
      check(S, `${route}: once the main button has scrolled away the bar is pinned flush to the bottom edge`, !mid.hiddenCls && Math.abs(mid.bottom - mid.vh) <= 1, JSON.stringify(mid));
    }
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
}

/* ---------- failures: honest errors, never a false success ---------- */
async function failures(browser) {
  const S = "stress failures";
  const fill = async (page) => {
    await page.locator("form input[name=email]").first().fill("playwright-test@example.invalid");
    await page.locator("form input[name=consent]").first().check();
  };
  const submit = (page) => page.locator("form button[type=submit]").first().click();
  const formPage = "/community";
  {
    const { ctx, page, errors } = await open(browser, VIEWPORTS[5]);
    // failed images
    await page.route(/\/_next\/image|\/media\/products\//, (r) => r.abort());
    for (const r of ["/", "/shop", THOBE]) {
      await goB(page, r, 700);
      const m = await page.evaluate(() => ({ over: Math.max(0, document.documentElement.scrollWidth - innerWidth), h1: !!document.querySelector("h1"), text: document.body.innerText.length }));
      check(S, `every photograph fails on ${r}: page still readable and unbroken`, m.over <= 1 && m.h1 && m.text > 200, JSON.stringify(m));
    }
    await page.unroute(/\/_next\/image|\/media\/products\//);

    const cases = [
      ["connection dropped", (r) => r.abort()],
      ["server error 500", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Boom" }) })],
      ["service unavailable 503", (r) => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Sign-ups are opening soon." }) })],
      ["HTML error page", (r) => r.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" })],
    ];
    for (const [name, handler] of cases) {
      await goB(page, formPage, 500);
      await page.route("**/api/subscribe", handler);
      await fill(page); await submit(page);
      await page.waitForTimeout(700);
      const text = await page.locator("main").innerText();
      const alert = await page.locator('[role="alert"]').allInnerTexts();
      check(S, `sign-up ${name}: an error is shown, no success, form still usable`, alert.some((t) => t.trim().length > 2) && !/Thank you|on the list/i.test(text) && !(await page.locator("form button[type=submit]").first().isDisabled()), JSON.stringify(alert));
      await page.unroute("**/api/subscribe");
    }
    // invalid input never reaches the network
    let calls = 0;
    await page.route("**/api/subscribe", (r) => { calls++; r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
    await goB(page, formPage, 500);
    await page.locator("form input[name=email]").first().fill("not-an-email");
    await submit(page); await page.waitForTimeout(300);
    check(S, "invalid email: blocked in the browser, no request sent", calls === 0);
    await page.locator("form input[name=email]").first().fill("playwright-test@example.invalid");
    await submit(page); await page.waitForTimeout(300);
    check(S, "consent not given: blocked, no request sent", calls === 0);
    await page.unroute("**/api/subscribe");

    // slow response: pending state, one request even when clicked repeatedly
    let slowCalls = 0;
    await goB(page, formPage, 500);
    await page.route("**/api/subscribe", async (r) => { slowCalls++; await new Promise((x) => setTimeout(x, 2500)); r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
    await fill(page); await submit(page);
    await page.waitForTimeout(300);
    const busy = await page.locator("form button[type=submit]").first().isDisabled();
    await page.locator("form button[type=submit]").first().click({ force: true, timeout: 300 }).catch(() => {});
    await page.waitForTimeout(2600);
    check(S, "slow response: button disabled while pending, repeated clicks send one request", busy && slowCalls === 1, `busy=${busy} calls=${slowCalls}`);
    check(S, "success appears only after the server confirms", /on the list/i.test(await page.locator("main").innerText()));
    await page.unroute("**/api/subscribe");

    // submission interrupted by navigation
    await goB(page, formPage, 500);
    await page.route("**/api/subscribe", async (r) => { await new Promise((x) => setTimeout(x, 1500)); try { await r.abort(); } catch { /* page already left */ } });
    await fill(page); await submit(page);
    await page.waitForTimeout(100);
    await page.goto(BASE + "/shop", { waitUntil: "load" }); await page.waitForTimeout(800);
    check(S, "navigating away mid-submission: next page loads cleanly", (await page.locator("h1").count()) > 0);
    await page.unroute("**/api/subscribe");
    // partnerships enquiry, same honesty
    await goB(page, "/partnerships", 500);
    const enq = await page.locator("form").count();
    if (enq) {
      await page.route("**/api/enquiry", (r) => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Enquiries are opening soon." }) }));
      const email = page.locator("form input[type=email]").first();
      await email.fill("playwright-test@example.invalid");
      for (const t of await page.locator("form input[type=text]:visible").all()) await t.fill("Test").catch(() => {});
      for (const t of await page.locator("form textarea").all()) await t.fill("Test message for an automated check.").catch(() => {});
      for (const c of await page.locator("form input[type=checkbox][required]").all()) await c.check().catch(() => {});
      await page.locator("form button[type=submit]").first().click(); await page.waitForTimeout(600);
      check(S, "enquiry while the service is down: honest message, no confirmation", !/received|thank you|we.ll be in touch/i.test(await page.locator("main").innerText()) || /opening soon/i.test(await page.locator("main").innerText()));
    }
    check(S, "no unexpected console errors (aborted/5xx requests are expected)", errors.filter((e) => !/Failed to load resource|ERR_FAILED|ERR_ABORTED|status of 5\d\d/.test(e)).length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
}

/* ---------- compatibility (Chromium only in this environment) ---------- */
async function compat(browser) {
  // No View Transitions API: navigation still works and content shows (the .route-in fade is the fallback)
  {
    const S = "stress compat no-ViewTransition";
    const { ctx, page, errors } = await open(browser, VIEWPORTS[5]);
    await page.addInitScript(() => { try { delete Document.prototype.startViewTransition; Object.defineProperty(document, "startViewTransition", { value: undefined, configurable: true }); } catch {} });
    await goB(page, "/shop", 700);
    check(S, "API genuinely absent in this run", await page.evaluate(() => typeof document.startViewTransition !== "function"));
    await page.locator("article a").first().click(); await page.waitForTimeout(1200);
    const vis = await page.evaluate(() => { const m = document.querySelector("main"); return { url: location.pathname, op: getComputedStyle(m).opacity, h1: !!m.querySelector("h1") }; });
    check(S, "product page opens and is fully visible without View Transitions", /\/products\//.test(vis.url) && vis.h1 && Number(vis.op) === 1, JSON.stringify(vis));
    await page.goBack(); await page.waitForTimeout(900);
    check(S, "Back works and the collection is visible", /\/shop/.test(new URL(page.url()).pathname) && (await page.locator("article").count()) > 5);
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  // Mobile landscape + extra desktop widths
  for (const [name, w, h, mobile] of [["phone landscape 844x390", 844, 390, true], ["small phone landscape 667x375", 667, 375, true], ["tablet landscape 1180x820", 1180, 820, true], ["desktop 1920", 1920, 1080, false], ["desktop 2560", 2560, 1440, false]]) {
    const S = `stress compat ${name}`;
    const { ctx, page, errors } = await open(browser, { name, width: w, height: h, mobile });
    const bad = [];
    for (const r of ["/", "/shop", "/collections/signature-shemaghs", THOBE, "/pages/faq"]) {
      await goB(page, r, 500);
      const m = await page.evaluate(() => ({ over: Math.max(0, document.documentElement.scrollWidth - innerWidth), clipped: [...document.querySelectorAll("h1,h2,h3,button,a")].filter((e) => e.scrollWidth > e.clientWidth + 2 && ["hidden", "clip"].includes(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow !== "ellipsis" && e.offsetParent && !e.classList.contains("sr-only")).length, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).length }));
      if (m.over > 1 || m.clipped || m.broken) bad.push(`${r} ${JSON.stringify(m)}`);
    }
    check(S, "5 pages: no overflow, clipping or broken images", bad.length === 0, bad.join(" | "));
    // hero: headline and primary action visible inside the first screen
    await goB(page, "/", 900);
    const hero = await page.evaluate(() => { const h = document.querySelector("section h1")?.getBoundingClientRect(); const a = [...document.querySelectorAll("section a")].find((x) => /shop the collection/i.test(x.textContent))?.getBoundingClientRect(); return { h1: h && h.top >= 0 && h.bottom <= innerHeight, cta: a && a.top >= 0 && a.bottom <= innerHeight }; });
    check(S, "hero headline and primary action fit the first screen", hero.h1 && hero.cta, JSON.stringify(hero));
    // product: the buy button is reachable by scrolling and not covered
    await goB(page, THOBE, 600);
    const reach = await page.getByRole("button", { name: /^Add to bag$/ }).first().evaluate(async (b) => { b.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise((r) => setTimeout(r, 500)); const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.contains(top) || top === b; });
    check(S, "product page: buy button reachable and not covered", reach);
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  // Larger browser text (150% and 200%)
  for (const scale of [150, 200]) {
    const S = `stress compat text ${scale}%`;
    const { ctx, page, errors } = await open(browser, VIEWPORTS[1]);
    await page.addInitScript((s) => { const st = document.createElement("style"); st.textContent = `html{font-size:${s}% !important}`; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st)); }, scale);
    const bad = [];
    for (const r of ["/", "/shop", THOBE, "/pages/contact"]) {
      await goB(page, r, 600);
      const m = await page.evaluate(() => ({ over: Math.max(0, document.documentElement.scrollWidth - innerWidth) }));
      if (m.over > 1) bad.push(`${r} overflow ${m.over}`);
    }
    await goB(page, "/", 500);
    await page.getByRole("button", { name: "Open menu" }).click(); await page.waitForTimeout(700);
    const menu = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d && d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll("a")].every((a) => a.getBoundingClientRect().right <= innerWidth + 1); });
    await page.keyboard.press("Escape");
    check(S, "key pages and the full-screen menu do not overflow sideways", bad.length === 0 && menu, bad.join(" | ") + ` menu=${menu}`);
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  // Keyboard: complete a purchase path without a pointer
  {
    const S = "stress compat keyboard";
    const { ctx, page, errors } = await open(browser, VIEWPORTS[5]);
    await goB(page, THOBE, 600);
    let reached = false;
    for (let i = 0; i < 60 && !reached; i++) { await page.keyboard.press("Tab"); reached = await page.evaluate(() => /^Add to bag$/.test(document.activeElement?.textContent?.trim() || "")); }
    check(S, "Tab reaches Add to bag", reached);
    await page.keyboard.press("Enter"); await page.waitForTimeout(700);
    check(S, "Enter adds and the bag dialog opens with focus inside it", (await dialogs(page)) === 1 && (await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))));
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    check(S, "Escape closes it and focus returns to the page controls", (await dialogs(page)) === 0 && (await page.evaluate(() => document.activeElement !== document.body)));
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
}

module.exports = { content, bag, interaction, pinnedBar, failures, compat };
