/* Acquisition dashboard (Part 2A), local browser with a MOCKED API. Level of verification: local browser; NOT live, NOT against a database.
 * Run against a build made with a fake Supabase URL (see admin.cjs header), on :3102. The signed-in session and every /api/admin/* answer are fabricated in the
 * browser from SYNTHETIC fixtures (tests/e2e-fixtures.test.ts, computed with the real libraries). The carousel images come from the real renderer
 * (scripts/render-deck.mjs), so what is checked on screen is the real pixels. Server routes, authentication and the database are NOT exercised here.
 *   E2E_FIXTURES=/path/acq-fixtures.json E2E_SLIDES=/path/to/rendered-dir E2E_SHOTS=/path/out node tests/e2e/acquisition.cjs */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const BASE = process.env.E2E_ADMIN_BASE || "http://localhost:3102";
const FX = JSON.parse(fs.readFileSync(process.env.E2E_FIXTURES, "utf8"));
const SLIDES = process.env.E2E_SLIDES; const SHOTS = process.env.E2E_SHOTS || "."; fs.mkdirSync(SHOTS, { recursive: true });
const results = []; const check = (name, ok, detail = "") => { results.push({ name, ok: Boolean(ok) }); console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${ok || !detail ? "" : "  -> " + detail}`); return ok; };
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const png = (i) => fs.readFileSync(path.join(SLIDES, `slide-${String(i + 1).padStart(2, "0")}.png`));
const carouselId = FX.acquisition.items[0].id;

async function open(browser, vp) {
  const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true });
  await ctx.addInitScript(() => {
    const exp = Math.floor(Date.now() / 1000) + 86400 * 30;
    localStorage.setItem("sb-127-auth-token", JSON.stringify({ access_token: "fake.access.token", refresh_token: "fake", token_type: "bearer", expires_in: 86400 * 30, expires_at: exp, user: { id: "11111111-1111-4111-8111-111111111111", email: "playwright-test@example.invalid", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } }));
  });
  const page = await ctx.newPage(); const errors = []; const posts = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/api/admin/**", async (route) => {
    const req = route.request(); const u = new URL(req.url()); const p = u.pathname;
    const json = (b, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b) });
    if (req.method() === "POST") {
      const body = JSON.parse(req.postData() || "{}");
      if (p.endsWith("/acquisition/carousel")) {
        posts.push({ path: p, slide: body.slide, format: body.format, headline: body.deck?.slides?.[body.slide ?? 0]?.headline, slides: body.deck?.slides?.length });
        if (body.format === "zip") return route.fulfill({ status: 200, contentType: "application/zip", body: fs.readFileSync(path.join(SLIDES, "carousel.zip")) });
        return route.fulfill({ status: 200, contentType: "image/png", body: png(Math.min(body.slide ?? 0, 4)) });
      }
      posts.push({ path: p, op: body.op, id: body.id, section: body.section, fields: body.fields, to: body.to });
      return json({ ok: true, ...(body.op === "item.regenerate" ? { value: "A calm, longer-lasting cap for everyday wear.", section: body.section } : {}) });
    }
    if (p === "/api/admin/acquisition") return json(FX.acquisition);
    if (p === "/api/admin/acquisition/insights") return json(FX.insightsData);
    if (p === "/api/admin/affiliates") return json(FX.aff);
    if (p === "/api/admin/acquisition/carousel") return json({ title: "SYNTHETIC carousel: Al Mukallah", deck: FX.deck, photos: [{ ref: "photo:al-mukallah-royal-black:1", label: "Al Mukallah, photograph 1" }, { ref: "photo:al-mukallah-royal-black:2", label: "Al Mukallah, photograph 2" }], templates: ["cover", "statement", "steps", "closing"].map((k) => ({ key: k, label: k })), sizes: [{ key: "instagram_portrait", label: "Instagram portrait 4:5" }, { key: "instagram_square", label: "Instagram square" }, { key: "tiktok_photo", label: "TikTok photo 9:16" }] });
    return json({ error: "not mocked" }, 404);
  });
  return { ctx, page, errors, posts };
}
const axe = async (page) => { await page.addScriptTag({ content: axeSrc }); return page.evaluate((tags) => axe.run(document, { runOnly: { type: "tag", values: tags } }), TAGS); };
const fmt = (r) => r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].target.join(" ").slice(0, 80)}`).join(" | ");
const tab = (page, name) => page.getByRole("tab", { name, exact: true }).click();

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const tag = vp.width;
    const { ctx, page, errors, posts } = await open(browser, vp);
    await page.goto(BASE + "/admin/acquisition", { waitUntil: "load" });
    await page.getByRole("tab", { name: "Content", exact: true }).waitFor({ timeout: 15000 });
    const main = () => page.locator("main").innerText();

    // Calendar
    let t = await main();
    check(`[${tag}] calendar shows synthetic drafts, approved and posted items`, /SYNTHETIC post 3/.test(t) && /SYNTHETIC idea/.test(t) && /drafted by the Content Agent/.test(t));
    check(`[${tag}] says nothing here posts, messages, ships or pays`, /Nothing here posts to Instagram or TikTok/.test(t));
    await page.screenshot({ path: path.join(SHOTS, `calendar-${tag}.png`), fullPage: true });
    const a1 = await axe(page); check(`[${tag}] calendar: no accessibility violations`, a1.violations.length === 0, fmt(a1));

    // Open an item and regenerate one section
    await page.getByRole("button", { name: "Open", exact: true }).nth(1).click();
    const regen = page.getByRole("button", { name: /^Regenerate hook/ });
    check(`[${tag}] editor offers per-section regenerate`, await regen.first().isVisible());
    await regen.first().click(); await page.waitForTimeout(400);
    check(`[${tag}] regenerate sends one item.regenerate request for one section`, posts.filter((p) => p.op === "item.regenerate").length === 1 && posts.find((p) => p.op === "item.regenerate").section === "hook", JSON.stringify(posts.filter((p) => p.op)));

    // Approve flow: ready for review button sends the stage op
    await page.getByRole("button", { name: "Ready for review" }).first().click(); await page.waitForTimeout(300);
    check(`[${tag}] "Ready for review" sends a stage change`, posts.some((p) => p.op === "item.stage" && p.to === "ready_for_review"));

    // Carousel studio
    await tab(page, "Carousel studio");
    await page.getByRole("combobox", { name: "Carousel", exact: true }).selectOption(carouselId);
    const img = page.getByRole("img", { name: /Preview of slide 1/ });
    await img.waitFor({ timeout: 15000 });
    const nat = await img.evaluate((e) => new Promise((r) => (e.complete ? r([e.naturalWidth, e.naturalHeight]) : e.addEventListener("load", () => r([e.naturalWidth, e.naturalHeight])))));
    check(`[${tag}] carousel preview is a real rendered image (${nat[0]}x${nat[1]}, 4:5)`, nat[0] === 1080 && nat[1] === 1350, String(nat));
    await page.screenshot({ path: path.join(SHOTS, `carousel-${tag}.png`), fullPage: true });
    const before = posts.filter((p) => p.path.endsWith("/carousel")).length;
    await page.getByLabel("Headline").fill("Black on black, edited");
    await page.waitForTimeout(1100);
    check(`[${tag}] editing the headline redraws the preview with the new text`, posts.some((p) => p.headline === "Black on black, edited") && posts.filter((p) => p.path.endsWith("/carousel")).length - before === 1, JSON.stringify(posts.slice(-3)));
    await page.getByRole("tab", { name: "2", exact: true }).click(); await page.waitForTimeout(900);
    check(`[${tag}] choosing slide 2 draws slide 2`, posts.some((p) => p.slide === 1 && p.format === "png"));
    const [dl1] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download this slide" }).click()]);
    const f1 = path.join(SHOTS, `dl-${tag}-${dl1.suggestedFilename()}`); await dl1.saveAs(f1);
    const b1 = fs.readFileSync(f1);
    check(`[${tag}] downloads one slide as a real PNG (${dl1.suggestedFilename()}, ${b1.length} bytes)`, b1.subarray(0, 8).toString("hex") === "89504e470d0a1a0a");
    const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download all (ZIP)" }).click()]);
    const f2 = path.join(SHOTS, `dl-${tag}-${dl2.suggestedFilename()}`); await dl2.saveAs(f2);
    const b2 = fs.readFileSync(f2);
    check(`[${tag}] downloads the whole deck as a ZIP of PNGs (${b2.length} bytes)`, b2.subarray(0, 2).toString() === "PK" && b2.includes(Buffer.from("slide-05.png")));
    await page.getByRole("button", { name: "Save to calendar" }).click(); await page.waitForTimeout(300);
    check(`[${tag}] "Save to calendar" writes the slide lines to the item`, posts.some((p) => p.op === "item.edit" && p.id === carouselId && Array.isArray(p.fields?.shot_list)));
    const a2 = await axe(page); check(`[${tag}] carousel studio: no accessibility violations`, a2.violations.length === 0, fmt(a2));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); check(`[${tag}] carousel studio fits the width (no sideways scroll)`, over <= 1, String(over));

    // Publishing and results
    await tab(page, "Publishing and results");
    await page.getByText("Overdue", { exact: true }).first().waitFor({ timeout: 10000 });
    t = await main();
    check(`[${tag}] publishing queue lanes: overdue, due today, this week, posted (an export is not a post)`, /Overdue/.test(t) && /Due today/.test(t) && /This week/.test(t) && /Recorded as posted by you/.test(t) && /Exported and waiting for its date/.test(t));
    check(`[${tag}] unreported metrics show as unavailable, never zero`, /unavailable|not reported|Not reported/i.test(t));
    await page.screenshot({ path: path.join(SHOTS, `publishing-${tag}.png`), fullPage: true });
    const a3 = await axe(page); check(`[${tag}] publishing and results: no accessibility violations`, a3.violations.length === 0, fmt(a3));

    // Profit and agents
    await tab(page, "Profit and agents");
    await page.getByRole("heading", { name: "Ramadan readiness" }).waitFor({ timeout: 10000 });
    t = await main();
    check(`[${tag}] profitability with a missing cost says so and shows no profit figure`, /Incomplete: gift packaging/.test(t) && /Gift packaging\s+Not entered/.test(t) && /Return on spend\s+n\/a/.test(t));
    check(`[${tag}] Ramadan readiness flags an at-risk product and a not-for-sale one`, /At risk|Lead time unknown/.test(t) && /Not on sale yet|Waiting list/.test(t));
    check(`[${tag}] partner monitor lists the synthetic partner`, /SYNTHETIC Partner A/.test(t));
    await page.screenshot({ path: path.join(SHOTS, `profit-${tag}.png`), fullPage: true });
    const a4 = await axe(page); check(`[${tag}] profit and agents: no accessibility violations`, a4.violations.length === 0, fmt(a4));

    // Affiliates (terms and commission ledger), Gifting
    await tab(page, "Affiliates");
    await page.getByText(/SYNA10|SYNTHETIC Partner A/).first().waitFor({ timeout: 10000 });
    await page.screenshot({ path: path.join(SHOTS, `affiliates-${tag}.png`), fullPage: true });
    const a5 = await axe(page); check(`[${tag}] affiliates: no accessibility violations`, a5.violations.length === 0, fmt(a5));

    check(`[${tag}] no console or page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length}/${results.length} checks passed`);
  process.exit(bad.length ? 1 : 0);
})();
