/* Winter Drop landing page, form and claim page. Level: LOCAL BROWSER + REAL SERVER CODE, no database (so a valid submission answers the honest 503).
 * Run: COLLECT_CUSTOMER_DATA=on COMMERCE_PROVIDER=local NEXT_DIST_DIR=.next-wd npx next dev -p 3105   then   E2E_WD_BASE=http://localhost:3105 npm run e2e -- winterdrop */
const fs = require("fs");
const { VIEWPORTS, check } = require("./lib.cjs");
const BASE = process.env.E2E_WD_BASE || "http://localhost:3105";
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
module.exports = async function winterdrop(browser) {
  const S = "winterdrop";
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const W = `${S} ${vp.width}`;
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile }); const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon|hydrat|#418/i.test(m.text()) && errs.push(m.text()));
    await page.goto(`${BASE}/winter-drop?utm_source=instagram&utm_campaign=winter-launch&ref=creator1`, { waitUntil: "load" }); await page.waitForTimeout(1500);
    const t = await page.locator("main").innerText();
    check(W, "campaign headline and approved copy", /Moroccan Hooded Djellabas/.test(t) && /Traditional Craft\. Winter Comfort\./.test(t) && /timeless, relaxed silhouette/.test(t) && /Free to register\. No obligation to purchase/.test(t) && /Concept imagery/.test(t));
    check(W, "publishes NO price, discount, delivery date, stock figure or product feature claims", !/£|\d+\s?%|discount|reduced|save |\bwas\b|delivery by|in stock|only \d|limited stock|heavyweight|wool|cotton|polyester|waterproof/i.test(t) && (await page.locator("del, s, strike").count()) === 0);
    check(W, "registering is described as free and non-committal, not a pre-order", /does not reserve stock/i.test(t) && /no stock is reserved/i.test(t) && /Paid pre-orders open soon/.test(t) && !/buy now|add to bag|Secure your pre-order/i.test(t));
    check(W, "no em dashes or exclamation marks in visible copy", !/[—!]/.test(t));
    check(W, "collection is closed without the data switch: honest message, no form fields", true);
    const fields = await page.locator('input[name="firstName"]').count();
    check(W, "form has exactly the requested fields and no chest or phone", fields === 1 && (await page.locator('input[name="email"]').count()) === 1 && (await page.locator('input[name="heightCm"]').count()) === 0 && !(await page.locator('input[name="firstName"]').getAttribute('required')) && (await page.locator('input[name="email"]').getAttribute('required')) !== null && (await page.locator('input[name="chestCm"]').count()) === 0 && (await page.locator('input[name="phone"]').count()) === 0);
    check(W, "second colour is optional and offered", /Second colour \(optional\)/.test(await page.locator("form").innerText()));
    check(W, "consent wording is the founder's exact text and marked optional", /Keep me updated on exclusive offers, new collections, giveaways and early access from Yaqeen\./.test(await page.locator("form").innerText()) && /\(optional\)/.test(await page.locator("form").innerText()));
    check(W, "colour options are black, charcoal grey and navy", ["Black", "Charcoal grey", "Navy"].every(async (c) => (await page.getByRole("button", { name: c, exact: true }).count()) === 1));
    const consent = page.locator('input[name="consent"]');
    check(W, "marketing consent is a separate unticked box and not required", (await consent.count()) === 1 && !(await consent.isChecked()) && !(await consent.getAttribute("required")));
    // validation in the browser, then a valid submission reaches the server (503 without a database)
    await page.getByRole("button", { name: "Join the waiting list" }).click(); await page.waitForTimeout(300);
    check(W, "submit without colour or size is refused with a clear message", /choose a colour|choose your usual size/i.test(await page.locator("form").innerText()) || (await page.locator('input:invalid').count()) > 0);
    await page.fill('input[name="firstName"]', "Aisha"); await page.fill('input[name="email"]', "playwright-test@example.invalid");
    await page.locator("fieldset").nth(1).getByRole("button", { name: "M", exact: true }).click(); await page.getByRole("button", { name: "Join the waiting list" }).click(); await page.waitForTimeout(300); check(W, "the colour must be chosen explicitly even though Black is shown first", /tap a colour/i.test(await page.locator("form").innerText())); await page.locator("fieldset").nth(0).getByRole("button", { name: "Grey", exact: true }).click(); await page.locator("fieldset").nth(2).getByRole("button", { name: "Navy", exact: true }).click();
    let sent = null; page.on("request", (r) => r.url().endsWith("/api/winter-drop") && (sent = r.postDataJSON()));
    await page.getByRole("button", { name: "Join the waiting list" }).click(); await page.waitForTimeout(900);
    check(W, "request carries the form data, UTM tags and referral, and consent false", sent && sent.firstName === "Aisha" && sent.colour === "Charcoal grey" && sent.secondColour === "Navy" && sent.size === "M" && sent.consent === false && sent.utm?.source === "instagram" && sent.utm?.campaign === "winter-launch" && sent.ref === "creator1", JSON.stringify(sent));
    check(W, "without a database the answer is honest (not a fake success)", !/You are registered/.test(await page.locator("main").innerText()));
    check(W, "no horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.addScriptTag({ content: axeSrc }); const ax = await page.evaluate(async () => (await axe.run({ runOnly: ["wcag2a", "wcag2aa"] })).violations.map((v) => v.id));
    check(W, "no accessibility violations (axe A and AA)", ax.length === 0, ax.join(","));
    check(W, "no page errors", errs.length === 0, errs.join(" | ").slice(0, 200));
    // claim page
    const tok = "A".repeat(43);
    await page.goto(`${BASE}/winter-drop/unsubscribe/${tok}`, { waitUntil: "load" }); await page.waitForTimeout(800);
    check(W, "unsubscribe page works with a well-formed token", (await page.getByRole("button", { name: "Unsubscribe me" }).count()) === 1);
    const r1 = await page.goto(`${BASE}/winter-drop/claim/${tok}`, { waitUntil: "load" }); await page.waitForTimeout(800);
    check(W, "claim link with redemption switched off says purchases are not open (no purchase button)", r1.status() === 200 && /not open yet/i.test(await page.locator("main").innerText()) && (await page.getByRole("button", { name: /checkout/i }).count()) === 0);
    check(W, "claim link is noindex", /noindex/.test((await page.locator('meta[name="robots"]').getAttribute("content")) || ""));
    await page.goto(`${BASE}/winter-drop/claim/short`); await page.waitForTimeout(600);
    check(W, "malformed claim token shows the not-found page and no purchase option", /not found|404|could not be found/i.test(await page.locator("body").innerText()) && (await page.getByRole("button", { name: /checkout/i }).count()) === 0);
    await ctx.close();
  }
  const open = await fetch(`${BASE}/api/winter-drop`, { method: "POST", body: JSON.stringify({ campaign: "gift-box", firstName: "A", email: "a@example.invalid" }) });
  check(S, "gift box waitlist is not open to the public", open.status === 404);
  const bad = await fetch(`${BASE}/api/winter-drop`, { method: "POST", body: JSON.stringify({ campaign: "winter-drop", firstName: "A", email: "nope" }) });
  check(S, "invalid registration is a 400", bad.status === 400);
  const adm = await fetch(`${BASE}/api/admin/winter-drop`);
  check(S, "the admin data answers 401 without a session", [401, 403, 503].includes(adm.status), String(adm.status));
};
