/* Personalised link engine. Level: LOCAL BROWSER + REAL SERVER CODE (page and /api/outreach/*) against a FAKE PostgREST (tests/e2e/mock-supabase.cjs).
 * Run: node tests/e2e/mock-supabase.cjs &  NEXT_DIST_DIR=.next-lp COMMERCE_PROVIDER=supabase SUPABASE_SERVICE_ROLE_KEY=x NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399
 *      NEXT_PUBLIC_SUPABASE_ANON_KEY=test npx next dev -p 3103   then   npm run e2e -- landing */
const fs = require("fs");
const { VIEWPORTS, check } = require("./lib.cjs");
const BASE = process.env.E2E_LP_BASE || "http://localhost:3103"; const MOCK = "http://127.0.0.1:54399";
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const tok = (c) => c.repeat(32);
const mock = async (path) => (await fetch(MOCK + path)).json();
const reset = () => fetch(MOCK + "/__reset");
module.exports = async function landing(browser) {
  const S = "landing";
  // 1. Scanners and previews: fetching the page (no scripts run) consumes and records nothing, any number of times.
  await reset();
  for (let i = 0; i < 4; i++) { const r = await fetch(`${BASE}/o/${tok("A")}`, { headers: { "user-agent": "Microsoft Defender SafeLinks / Slackbot-LinkExpanding" } }); if (i === 0) check(S, "scanner fetch: page renders (200)", r.status === 200); }
  const m1 = await mock("/__log");
  check(S, "four scanner fetches recorded no events and no leads", m1.events.length === 0 && m1.leads.length === 0, JSON.stringify({ e: m1.events.length, l: m1.leads.length }));
  check(S, "the link is still valid after scans", (await fetch(`${BASE}/o/${tok("A")}`)).status === 200 && /Request a private quote/.test(await (await fetch(`${BASE}/o/${tok("A")}`)).text()));
  // 2. Bad links
  for (const [c, re, name] of [["B", /expired/i, "expired"], ["C", /expired/i, "revoked"], ["Z", /isn.t valid/i, "unknown"]]) {
    const html = await (await fetch(`${BASE}/o/${tok(c)}`)).text(); check(S, `${name} link shows a calm message and no form`, re.test(html) && !/id="respond"/.test(html));
  }
  // 3. Browser, two sizes
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const W = `${S} ${vp.width}`; await reset();
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile }); const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon|hydrat/i.test(m.text()) && errs.push(m.text()));
    await page.goto(`${BASE}/o/${tok("A")}`, { waitUntil: "load" }); await page.waitForTimeout(2200);
    const t = await page.locator("main").innerText();
    check(W, "tailored hero, three steps and one clear call to action", /SYNTHETIC private quote for Acme/.test(t) && /01/.test(t) && /02/.test(t) && /03/.test(t) && /Request a private quote/.test(t));
    check(W, "no prices, no order wording, no personal data beyond what the founder wrote", !/[£$€]\s?\d/.test(t) && /does not place an order/.test(t) && !/@/.test(t));
    check(W, "noindex and no-referrer", /noindex/.test((await page.locator('meta[name="robots"]').getAttribute("content")) || "") && /no-referrer/.test((await page.locator('meta[name="referrer"]').getAttribute("content")) || ""));
    check(W, "no horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    let m = await mock("/__log"); check(W, "a real browser records exactly one visit after the page has run", m.events.filter((e) => e.event === "view").length === 1, String(m.events.length));
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2000); m = await mock("/__log"); check(W, "reloading in the same session does not inflate visits", m.events.filter((e) => e.event === "view").length === 1);
    await page.locator("#respond").getByLabel("Your name").fill("Aisha Rahman"); await page.waitForTimeout(300); m = await mock("/__log"); check(W, "starting the form records engagement, not a lead", m.events.some((e) => e.event === "form_start") && m.leads.length === 0);
    await page.locator("#respond").getByLabel("Email").fill("Aisha@Acme.invalid"); await page.locator("#respond").getByLabel(/Roughly how many/).selectOption("100"); await page.locator("#respond").getByLabel(/Anything we should know/).fill("For Eid"); await page.getByRole("button", { name: "Send", exact: true }).click(); await page.waitForTimeout(700);
    m = await mock("/__log"); const lead = m.leads[0];
    check(W, "intentional submit records one quote request with lower-cased email and quantity", m.leads.length === 1 && lead.kind === "quote_request" && lead.quantity === 100 && lead.contact_email === "aisha@acme.invalid" && lead.organisation_id, JSON.stringify(lead));
    check(W, "thank-you says nothing was ordered", /Nothing has been ordered/.test(await page.locator("main").innerText()));
    check(W, "the link still works after a submission (not consumed)", (await fetch(`${BASE}/o/${tok("A")}`)).status === 200);
    await page.goto(`${BASE}/o/${tok("A")}`, { waitUntil: "load" }); await page.waitForSelector("main h1", { timeout: 15000 }); await page.waitForTimeout(1200); await page.addScriptTag({ content: axeSrc }); const ax = await page.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] } }));
    check(W, "accessibility (axe) no violations on the landing page", ax.violations.length === 0, ax.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].target.join(" ").slice(0, 60)}`).join(" | "));
    check(W, "no console errors", errs.length === 0, errs.join(" | ").slice(0, 200));
    await ctx.close();
  }
  // 4. API rules: validation, duplicate gift claims, expiry
  await reset();
  const post = (b) => fetch(`${BASE}/api/outreach/lead`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
  const addr = { name: "A Rahman", line1: "1 Test Road", city: "Leeds", postcode: "LS1 1AA", country: "GB" };
  const claim = { token: tok("D"), kind: "gift_claim", name: "Aisha", email: "a@b.invalid", address: addr };
  check(S, "page view alone never creates a gift claim", (await fetch(`${BASE}/o/${tok("D")}`)).status === 200 && (await mock("/__log")).leads.length === 0);
  const r1 = await post(claim); const r2 = await post({ ...claim, email: "other@b.invalid" });
  check(S, "first gift claim accepted, second refused as a duplicate", r1.status === 200 && r2.status === 409, `${r1.status} ${r2.status}`);
  check(S, "gift claim over the approved quantity is refused", (await post({ ...claim, quantity: 3 })).status === 400);
  check(S, "a gift claim on a link with no approved gift is refused", (await post({ ...claim, token: tok("A") })).status === 400);
  check(S, "expired and revoked links take no enquiries", (await post({ ...claim, token: tok("B"), kind: "interest" })).status === 409 && (await post({ ...claim, token: tok("C"), kind: "interest" })).status === 409);
  check(S, "bad email and missing name are refused", (await post({ token: tok("A"), kind: "interest", name: "", email: "x" })).status === 400);
  const ev = await fetch(`${BASE}/api/outreach/engage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: tok("Z"), event: "view" }) });
  check(S, "engagement for an unknown link reveals nothing and records nothing", ev.status === 200 && (await ev.json()).ok === true && (await mock("/__log")).events.length === 0);
};
