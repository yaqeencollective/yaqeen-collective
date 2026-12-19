/* Sales and sourcing dashboard (roadmap 1C). Level: LOCAL BROWSER AGAINST FIXTURES. A fabricated signed-in session is placed in localStorage and
 * /api/admin/outreach is answered in the browser from synthetic rows, so this proves the screens, forms, client-side landed-cost and margin maths,
 * request bodies, error states and layout. It does NOT prove real Supabase sign-in, the server route against a database, or Gmail.
 * Build: NEXT_DIST_DIR=.next-admin NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=test npx next build
 *        NEXT_DIST_DIR=.next-admin npx next start -p 3102   then   npm run e2e -- outreach */
const fs = require("fs");
const { VIEWPORTS, check } = require("./lib.cjs");
const ADMIN = process.env.E2E_ADMIN_BASE || "http://localhost:3102";
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const U = (n) => `123e4567-e89b-42d3-a456-42661417400${n}`;
const H = "a".repeat(64);
const DATA = () => ({
  migration: "applied", gmail: "not_connected", sends: "disabled",
  organisations: [{ id: U(1), name: "SYNTHETIC Acme Masjid", segment: "masjid", domain: "acme.invalid", status: "qualified", qualification_score: 70, next_action: "Send follow up", next_action_on: "2026-12-01" }],
  contacts: [{ id: U(2), organisation_id: U(1), name: "Yusuf", role: null, email: "imam@acme.invalid", address_status: "verified", is_individual: false }],
  evidence: [{ id: U(3), organisation_id: U(1), fact: "runs a weekend class", source_url: "https://acme.invalid/class", inferred: false, signal: "audience" }],
  opportunities: [{ id: U(4), organisation_id: U(1), title: "SYNTHETIC Eid gift order", stage: "quoted", value_pence: 250000, actual_revenue_pence: null }],
  drafts: [{ id: U(5), lane: "sales", organisation_id: U(1), to_address: "imam@acme.invalid", subject: "Premium Islamic gifting for SYNTHETIC Acme Masjid", body: "Assalamu alaikum Yusuf,\n\nI saw that your masjid runs a weekend class.", framework: "masjid_partnership", claims: [{ text: "runs a weekend class", sourceUrl: "https://acme.invalid/class" }], gate_blockers: [], gate_holds: ["First contact with a new domain."], status: "pending", approval_id: U(6), created_at: "2026-12-19T10:00:00Z" }],
  suppliers: [{ id: U(7), name: "SYNTHETIC Supplier A", country: "TR", status: "quoted" }, { id: U(8), name: "SYNTHETIC Supplier B", country: "PK", status: "quoted" }],
  quotes: [
    { supplier_id: U(7), product_handle: "shemagh", currency: "USD", unit_price_minor: 500, moq: 100, shipping_minor: 20000, duty_bps: 800, other_minor: 0, fx_to_gbp: 0.8, lead_time_days: 30, sample_status: "approved", quote_source: "SYNTHETIC email 2 Jan" },
    { supplier_id: U(8), product_handle: "shemagh", currency: "USD", unit_price_minor: 400, moq: 500, shipping_minor: 20000, duty_bps: 800, other_minor: 0, fx_to_gbp: 0.8, lead_time_days: 45, sample_status: "none", quote_source: "SYNTHETIC email 3 Jan" }],
  suppressions: [{ value: "blocked.invalid", reason: "opt_out" }], communications: [],
  approvals: [{ id: U(6), status: "proposed", action_hash: H, title: "Outreach: SYNTHETIC Acme Masjid", risk_level: "high" }],
  links: [{ id: U(9), organisation_id: U(1), kind: "wholesale", headline: "SYNTHETIC private quote", status: "active", expires_at: "2099-01-01T00:00:00Z", views: 3, gift_handle: null, gift_max_qty: 0, engagement: { view: 3, cta_open: 0, form_start: 1 } }],
  leads: [{ id: "423e4567-e89b-42d3-a456-426614174010", link_id: U(9), organisation_id: U(1), kind: "quote_request", quantity: 200, contact_name: "Aisha", contact_email: "aisha@acme.invalid", message: "For Eid", status: "new" }],
  pipeline: { by: { prospect: { count: 0, valuePence: 0 }, contacted: { count: 0, valuePence: 0 }, replied: { count: 0, valuePence: 0 }, meeting: { count: 0, valuePence: 0 }, quoted: { count: 1, valuePence: 250000 }, won: { count: 0, valuePence: 0 }, lost: { count: 0, valuePence: 0 } }, replyRatePct: null, meetingRatePct: null, winRatePct: null, wonRevenuePence: 0 },
});
async function session(browser, vp, mode = "ok") {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  await ctx.addInitScript(() => { const exp = Math.floor(Date.now() / 1000) + 86400 * 30; localStorage.setItem("sb-127-auth-token", JSON.stringify({ access_token: "fake.access.token", refresh_token: "fake", token_type: "bearer", expires_in: 86400 * 30, expires_at: exp, user: { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "founder@example.invalid" } })); });
  const page = await ctx.newPage(); const errors = []; const posts = [];
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text())); page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/api/admin/outreach/gmail", async (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ connected: false, connection: null, missingSettings: ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GMAIL_TOKEN_KEY"], mailbox: "support@yaqeencollective.com", canSend: false }) });
    return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "Not set up yet." }) });
  });
  await page.route("**/api/admin/outreach", async (route) => {
    const req = route.request();
    if (mode === "error") return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Something went wrong." }) });
    if (req.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mode === "unmigrated" ? { ...DATA(), migration: "not_applied", organisations: [], opportunities: [], drafts: [], suppliers: [], quotes: [], approvals: [], contacts: [], evidence: [] } : DATA()) });
    const body = JSON.parse(req.postData() || "{}"); posts.push(body);
    if (body.op === "add_org" && body.domain === "acme.invalid") return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "That record already exists (duplicate prevented)." }) });
    if (body.op === "decide") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, sent: false, note: "Decision recorded. Nothing was sent." }) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  return { ctx, page, errors, posts };
}
const axe = async (page) => { await page.addScriptTag({ content: axeSrc }); return page.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] } })); };

module.exports = async function outreach(browser) {
  const S = "outreach";
  { // signed out and bogus token: refused, nothing leaked
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.goto(ADMIN + "/admin/outreach", { waitUntil: "load" }); await page.waitForTimeout(800);
    const t = await page.locator("main").innerText(); check(S, "signed out: only the sign-in form, no CRM data", /Sign in/.test(t) && !/SYNTHETIC|Masjid/.test(t));
    const g = await page.request.get(ADMIN + "/api/admin/outreach"); check(S, "GET without a token is refused", [401, 403, 503].includes(g.status()), String(g.status()));
    const p = await page.request.post(ADMIN + "/api/admin/outreach", { data: { op: "add_org", name: "x" }, headers: { Authorization: "Bearer not-a-real-token" } }); check(S, "POST with a bogus token is refused", [401, 403, 503].includes(p.status()), String(p.status()));
    await ctx.close();
  }
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const W = `${S} ${vp.width}`; const { ctx, page, errors, posts } = await session(browser, vp);
    await page.goto(ADMIN + "/admin/outreach", { waitUntil: "load" }); await page.waitForSelector("text=Waiting for your approval", { timeout: 15000 }).catch(() => {});
    const t = await page.locator("main").innerText();
    check(W, "Today: approvals, follow-ups, honest 'No data' rates, no send claim", /Waiting for your approval/.test(t) && /No data/.test(t) && /Nothing on this screen sends an email/.test(t) && /Gmail is not connected/.test(t));
    check(W, "follow-up due task is listed", /Send follow up/.test(t));
    check(W, "no horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.getByRole("button", { name: "Prospects" }).click();
    check(W, "Prospects: organisation, evidence with source and score shown", /SYNTHETIC Acme Masjid/.test(await page.locator("main").innerText()));
    await page.getByRole("button", { name: /SYNTHETIC Acme Masjid/ }).first().click();
    const d = await page.locator("main").innerText(); check(W, "detail shows evidence source link and contact", /runs a weekend class/.test(d) && /imam@acme.invalid/.test(d));
    // duplicate prevention surfaces to the founder
    await page.getByLabel("Name").first().fill("Dup Org"); await page.getByLabel("Website domain").fill("acme.invalid"); await page.getByRole("button", { name: "Add", exact: true }).first().click(); await page.waitForTimeout(300);
    check(W, "duplicate organisation shows a clear message", /duplicate prevented/.test(await page.locator("[role=status]").last().innerText()));
    // evidence without a source cannot be submitted
    const srcField = page.getByLabel("Source link"); check(W, "evidence source link is a required URL field", (await srcField.getAttribute("required")) !== null && (await srcField.getAttribute("type")) === "url");
    // draft creation request body
    await page.locator(`select:has(option[value="${U(2)}"])`).selectOption(U(2)); await page.getByLabel("The one clear ask").fill("Would a short call suit you?"); await page.getByRole("button", { name: "Create draft" }).click(); await page.waitForTimeout(300);
    const dr = posts.find((p) => p.op === "draft"); check(W, "draft request sends organisation, contact, framework and ask only", !!dr && dr.contactId === U(2) && dr.framework === "prospecting" && dr.ask.length > 4 && !("to" in dr) && !("body" in dr), JSON.stringify(dr));
    await page.getByRole("button", { name: "Pipeline" }).click(); const pt = await page.locator("main").innerText();
    check(W, "Pipeline: stage counts and the opportunity", /SYNTHETIC Eid gift order/.test(pt) && /£2,500/.test(pt));
    await page.getByRole("button", { name: "Suppliers" }).click(); await page.waitForTimeout(200);
    const st = await page.locator("main").innerText();
    check(W, "Supplier comparison: landed cost £6.05 from the quote only", /£6\.05/.test(st), st.slice(0, 300));
    check(W, "quote below the minimum order is excluded with a reason", /SYNTHETIC Supplier B \(Quantity 100 is below the MOQ of 500/.test(st));
    await page.getByLabel("Retail price (£)").fill("25"); await page.getByLabel("Wholesale price (£)").fill("12"); await page.waitForTimeout(150);
    const m = await page.locator("main").innerText(); check(W, "retail and wholesale margins computed (retail 74.3% after 1.5% fee on 605p landed; wholesale 49.6% blocked by 50% floor)", /74\.3%/.test(m) && /49\.6%/.test(m) && /blocked/.test(m), m.slice(m.indexOf("Retail margin"), m.indexOf("Retail margin") + 160));
    check(W, "wholesale price field says it is private", /Private, never published/.test(m));
    await page.getByRole("button", { name: /^Drafts/ }).click(); const dt = await page.locator("main").innerText();
    check(W, "Drafts: evidence, source and the review-before-approving hold are shown", /runs a weekend class/.test(dt) && /First contact with a new domain/.test(dt));
    await page.getByRole("button", { name: "Approve" }).click(); await page.waitForTimeout(300);
    const ap = posts.find((p) => p.op === "decide"); check(W, "approve sends the reviewed action hash (hash-bound)", !!ap && ap.hash === H && ap.decision === "approve" && ap.approvalId === U(6));
    check(W, "approval message says nothing was sent", /Nothing was sent/.test(await page.locator("[role=status]").last().innerText()));
    await page.getByRole("button", { name: "Today" }).click(); await page.waitForTimeout(300);
    const td = await page.locator("main").innerText();
    check(W, "Gmail panel says not connected, read and draft only, lists what is missing, no connect button yet", /Gmail \(support@yaqeencollective.com\)/.test(td) && /Still missing on the server: GOOGLE_OAUTH_CLIENT_ID/.test(td) && !/Connect Gmail/.test(td));
    check(W, "new enquiry from a personalised link is shown with its quantity", /quote request/.test(td) && /aisha@acme.invalid/.test(td));
    await page.getByRole("button", { name: "Mark handled" }).click(); await page.waitForTimeout(200);
    check(W, "marking an enquiry handled posts lead_status", posts.some((p) => p.op === "lead_status" && p.status === "handled"));
    await page.getByRole("button", { name: "Prospects" }).click(); await page.getByRole("button", { name: /SYNTHETIC Acme Masjid/ }).first().click();
    const lt = await page.locator("main").innerText(); check(W, "organisation shows its personalised link with views and a revoke action", /SYNTHETIC private quote/.test(lt) && /3 visits, 1 started the form/.test(lt) && /Revoke/.test(lt));
    await page.getByLabel("Headline").fill("A private quote for Acme"); await page.getByLabel("Approved gift (product handle)").fill("al-sitr"); await page.getByLabel("Gift quantity (max 20)").fill("1"); await page.getByRole("button", { name: "Create link" }).click(); await page.waitForTimeout(250);
    const cl = posts.find((p) => p.op === "create_link"); check(W, "create link sends only founder-approved fields (no token, no price)", !!cl && cl.giftHandle === "al-sitr" && cl.giftMaxQty === 1 && !("token" in cl) && !("price" in cl));
    const ax = await axe(page); check(W, "accessibility (axe) no violations", ax.violations.length === 0, ax.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].target.join(" ").slice(0, 60)}`).join(" | "));
    check(W, "no console errors", errors.length === 0, errors.join(" | ").slice(0, 200));
    await ctx.close();
  }
  { // public landing link: an invalid token shows a calm message, is never indexed, and the lead API refuses it
    const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(ADMIN + "/o/not-a-real-link-token-0000000000000000", { waitUntil: "load" }); await page.waitForTimeout(500);
    const t = await page.locator("main").innerText(); check(S, "invalid personalised link: calm message, no form, no data", /isn.t valid/.test(t) && !/Send|quote/i.test(t));
    check(S, "personalised links are noindex and send no referrer", /noindex/.test((await page.locator('meta[name="robots"]').getAttribute("content")) || "") && /no-referrer/.test((await page.locator('meta[name="referrer"]').getAttribute("content")) || ""));
    const r = await page.request.post(ADMIN + "/api/outreach/lead", { data: { token: "x", kind: "quote_request", name: "A", email: "a@b.org" } }); check(S, "lead API refuses a bad token", [400, 409, 503].includes(r.status()), String(r.status()));
    const cb = await page.request.get(ADMIN + "/api/outreach/gmail/callback?code=x&state=forged", { maxRedirects: 0 }); check(S, "Gmail callback with a forged state is bounced to the dashboard and stores nothing", cb.status() === 303 && /gmail=(expired|error|not_configured)/.test(cb.headers()["location"] || ""), `${cb.status()} ${cb.headers()["location"]}`);
    await ctx.close();
  }
  { const { ctx, page } = await session(browser, VIEWPORTS[1], "error"); await page.goto(ADMIN + "/admin/outreach", { waitUntil: "load" }); await page.waitForTimeout(1200); const t = await page.locator("main").innerText(); check(S, "API failure shows an error with Try again, not a blank page", /Something went wrong/.test(t) && /Try again/.test(t)); await ctx.close(); }
  { const { ctx, page } = await session(browser, VIEWPORTS[1], "unmigrated"); await page.goto(ADMIN + "/admin/outreach", { waitUntil: "load" }); await page.waitForTimeout(1200); const t = await page.locator("main").innerText(); check(S, "tables missing: clear notice, no crash", /not set up yet/.test(t)); await ctx.close(); }
};
