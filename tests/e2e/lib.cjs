/* Shared helpers for the browser regression suite (Step 15).
 * Run against a production build:  npx next build && npx next start -p 3100   then   npm run e2e
 * Playwright must be resolvable (pre-installed in the cloud sandbox; locally: npm i -D playwright && npx playwright install chromium).
 * Only reserved fake data is ever typed: playwright-test@example.invalid. Forms are expected to answer honestly (503) without Supabase. */
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE || "http://localhost:3100";
const VIEWPORTS = [
  { name: "375", width: 375, height: 812, mobile: true },
  { name: "390", width: 390, height: 844, mobile: true },
  { name: "430", width: 430, height: 932, mobile: true },
  { name: "768", width: 768, height: 1024, mobile: false },
  { name: "1024", width: 1024, height: 768, mobile: false },
  { name: "1440", width: 1440, height: 900, mobile: false },
];
const ROUTES = [
  "/", "/shop", "/collections/signature-shemaghs", "/collections/saudi-thobes", "/collections/kufis", "/collections/prayer-essentials",
  "/products/white-saudi-thobe-ad-daffa", "/products/al-mukallah-royal-black", "/search?q=thobe", "/cart",
  "/pages/about", "/pages/faq", "/pages/shipping", "/pages/returns", "/pages/contact", "/community", "/partnerships",
  "/winter", "/gifts", "/gifts/build?preset=gentleman", "/products/heavyweight-moroccan-djellaba", "/collections/yaqeen-clothing", "/collections/yaqeen-heritage", "/admin/launch",
];
const THOBE = "/products/white-saudi-thobe-ad-daffa";

const results = [];
function check(suite, name, ok, detail = "") {
  results.push({ suite, name, ok: Boolean(ok), detail });
  console.log(`${ok ? "  ok  " : "  FAIL"} [${suite}] ${name}${ok || !detail ? "" : "  -> " + detail}`);
  return ok;
}

async function launch() {
  return chromium.launch();
}

async function open(browser, vp, extra = {}) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: !!vp.mobile,
    hasTouch: !!vp.mobile,
    deviceScaleFactor: 1,
    ...extra,
  });
  // Vercel Deployment Protection: a scoped "Protection Bypass for Automation" secret (env only, never in git) is attached to requests for
  // OUR origin only, so it is never sent to a third party. Unset for local runs.
  const bypass = process.env.E2E_BYPASS_TOKEN;
  if (bypass && /^https:/.test(BASE)) {
    const origin = new URL(BASE).origin;
    await ctx.route(`${origin}/**`, (route) => route.continue({ headers: { ...route.request().headers(), "x-vercel-protection-bypass": bypass } }));
  }
  const page = await ctx.newPage();
  const errors = [];
  // Without Supabase the forms answer 503 on purpose ("opening soon"); the browser logs that as a console error. Everything else is fatal.
  const expected = (t) => /status of 503/.test(t);
  page.on("console", (m) => m.type() === "error" && !expected(m.text()) && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  return { ctx, page, errors };
}

async function go(page, route, wait = 500) {
  await page.goto(BASE + route, { waitUntil: "load" });
  await page.waitForTimeout(wait);
}

const dialogs = (page) => page.locator('[role="dialog"]').count();

module.exports = { BASE, VIEWPORTS, ROUTES, THOBE, results, check, launch, open, go, dialogs };
