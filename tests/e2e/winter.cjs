/* Winter collection and gifting, against a production build with NO database and NO Stripe (the real state of this repo):
 * nothing upcoming can be bought, forms answer honestly, the configurator enforces the rules, the server refuses bundles. */
const { BASE, VIEWPORTS, check, open, go } = require("./lib.cjs");

const DJ = "/products/heavyweight-moroccan-djellaba";

module.exports = async function winter(browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `winter ${vp.width}`;
    const { ctx, page, errors } = await open(browser, vp);

    // product page: upcoming, never sold out, never buyable
    await go(page, DJ, 900);
    const body = await page.locator("main").innerText();
    check(S, "djellaba reads Coming soon with a provisional price", /Coming soon/.test(body) && /£54\.99 to £59\.99/.test(body) && /provisional/i.test(body));
    check(S, "djellaba is never described as sold out", !/sold out/i.test(body));
    check(S, "no add to bag, delivery or checkout controls on an upcoming product", (await page.getByRole("button", { name: /add to bag/i }).count()) === 0 && !/Free UK delivery/.test(body));
    check(S, "robots noindex on the upcoming product page", (await page.locator('meta[name="robots"]').getAttribute("content"))?.includes("noindex"));
    await page.getByRole("button", { name: "Charcoal Grey", exact: true }).click();
    await page.getByRole("button", { name: "XL", exact: true }).click();
    check(S, "colour and size choices register", (await page.locator('form button[aria-pressed="true"]').allInnerTexts()).join() === "Charcoal Grey,XL");
    await page.locator('form input[name="email"]').fill("playwright-test@example.invalid");
    await page.getByRole("button", { name: /get early access/i }).click();
    await page.waitForFunction(() => /opening soon/i.test(document.querySelector("form [role=alert]")?.textContent || ""), null, { timeout: 5000 }).catch(() => {});
    check(S, "without a database the form says so honestly (no fake success)", /opening soon/i.test(await page.locator("form [role=alert]").innerText()) && (await page.getByText(/on the early access list/i).count()) === 0);

    // landing page
    await go(page, "/winter", 700);
    const w = await page.locator("main").innerText();
    check(S, "/winter: Coming soon, three colour concepts, no price commitment", /Coming soon/.test(w) && /Obsidian Black/.test(w) && /Charcoal Grey/.test(w) && /Desert Taupe/.test(w) && /provisional/.test(w));
    check(S, "/winter: no empty photograph boxes while no concept photography exists", (await page.locator("main img").count()) === 0);

    // shop, search, listing: coming-soon labels, no quick add
    await go(page, "/collections/yaqeen-clothing", 700);
    check(S, "range collection lists the djellaba as Coming soon with no quick add", /Coming soon/.test(await page.locator("main").innerText()) && (await page.locator("main").getByRole("button", { name: /quick add|add to bag/i }).count()) === 0);
    check(S, "range collection description is the owner's wording", /Thobes, winter djellabas and eventually abayas/.test(await page.locator("main").innerText()));

    // gifts landing
    await go(page, "/gifts", 700);
    const g = await page.locator("main").innerText();
    check(S, "/gifts: four curated boxes and an honest not-on-sale line", ["The Essentials", "The Gentleman", "The Heritage", "The Royal"].every((t) => g.includes(t)) && /not on sale yet/.test(g));

    // configurator
    await go(page, "/gifts/build?preset=gentleman", 900);
    const sum = page.locator("#gb-summary");
    check(S, "preset fills the box (3 pieces, total shown)", (await sum.locator('ul[aria-label="Contents preview"] li').count()) === 3 && /£\d+\.\d\d/.test(await sum.innerText()));
    check(S, "no add-to-bag while gift boxes are not on sale; early access is offered", (await page.getByRole("button", { name: /add gift box to bag/i }).count()) === 0 && (await sum.getByRole("button", { name: /early access/i }).count()) === 1);
    // capacity rule: Gentleman is 9 of the Medium box's 10 units, so it fits; adding a Quran (3 units) overflows it
    await page.getByRole("radio", { name: /Medium gift box/ }).click();
    check(S, "the Gentleman fits the Medium box", !/does not fit/i.test(await sum.innerText()));
    await page.getByRole("button", { name: /^Add .*Quran/i }).first().click();
    await page.waitForTimeout(150);
    check(S, "an impossible combination is refused with a clear reason", /does not fit/i.test(await sum.innerText()) && (await sum.locator("form").count()) === 0);
    await page.getByRole("button", { name: /Switch to the Large/ }).click();
    check(S, "the builder offers the smallest box that fits, and the early-access form returns", !/does not fit/i.test(await sum.innerText()) && (await sum.locator("form").count()) === 1);
    // message counter
    await page.locator("#gb-message").fill("Eid Mubarak");
    check(S, "personal message is previewed and counted", /“Eid Mubarak”/.test(await sum.innerText()) && /11 \/ 240/.test(await page.locator("main").innerText()));
    // waitlist from the builder is honest too
    await sum.locator('input[name="email"]').fill("playwright-test@example.invalid");
    await sum.getByRole("button", { name: /early access/i }).click();
    await page.waitForFunction(() => /opening soon/i.test(document.querySelector("#gb-summary form [role=alert]")?.textContent || ""), null, { timeout: 5000 }).catch(() => {});
    check(S, "gift waiting list answers honestly without a database", /opening soon/i.test(await sum.locator("form [role=alert]").innerText()));
    check(S, "the bag stays empty: nothing was added", (await page.evaluate(() => localStorage.getItem("yaqeen-bag-v2"))) == null || (await page.evaluate(() => localStorage.getItem("yaqeen-bag-v2"))) === "[]");

    // admin is closed without a session
    await go(page, "/admin/launch", 700);
    const a = await page.locator("main").innerText();
    check(S, "admin shows no data without Supabase", /Admin needs Supabase|Sign in/.test(a) && !/Registrations/.test(a));
    check(S, "admin is noindex", (await page.locator('meta[name="robots"]').getAttribute("content"))?.includes("noindex"));

    check(S, "no unexpected console errors in the browsing flows", errors.length === 0, errors.slice(0, 2).join(" | "));

    // server-side: bundles and invalid waitlist bodies (these deliberately provoke 4xx responses)
    const post = (url, body) => page.evaluate(async ([u, b]) => { const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); return { s: r.status, j: await r.json().catch(() => ({})) }; }, [url, body]);
    const items = await page.evaluate(async () => (await (await fetch("/shop")).text()).length); void items;
    const bundle = await post("/api/checkout", { items: [], bundles: [{ boxId: "medium", items: [{ variantId: "x", quantity: 1 }], quantity: 1, price: "0.01" }] });
    check(S, "checkout refuses a tampered or unavailable gift box (never 200)", bundle.s >= 400 && bundle.s < 500, JSON.stringify(bundle));
    const wl = await post("/api/waitlist", { email: "nope", productHandle: "heavyweight-moroccan-djellaba" });
    check(S, "waitlist rejects a bad email with 400", wl.s === 400);
    const live = await post("/api/waitlist", { email: "playwright-test@example.invalid", productHandle: "masri-banded-kufi-white" });
    check(S, "waitlist refuses a product that is already on sale", live.s === 400);
    const an = await page.evaluate(async () => (await fetch("/api/admin/launch")).status);
    check(S, "admin API is closed without a session", an === 503 || an === 401);

    await ctx.close();
  }

  // feeds and indexes never advertise unlaunched products
  const S = "winter feeds";
  const text = async (p) => (await fetch(BASE + p)).text();
  check(S, "sitemap omits upcoming products and unlaunched pages", !/djellaba|\/winter|\/gifts|\/admin/.test(await text("/sitemap.xml")));
  check(S, "Google feed omits upcoming products", !/djellaba|turkish-prayer-mat|premium-hardcover-quran/i.test(await text("/feeds/google.xml")));
  check(S, "robots disallows /admin/", /Disallow: \/admin\//.test(await text("/robots.txt")));
};
