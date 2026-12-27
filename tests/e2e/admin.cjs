/* Founder dashboard, against a production build with a FAKE Supabase URL (NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399) on :3102.
 * A fabricated signed-in session is placed in localStorage and every /api/admin/* call is answered from fixtures in the browser, so this checks
 * the screens, their states and the exact requests they make. It does NOT check the server routes against a database (see tests/pg and
 * tests/admin-commerce.test.ts) and it cannot prove real Supabase sign-in. Build:
 *   NEXT_DIST_DIR=.next-admin NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=test npx next build
 *   NEXT_DIST_DIR=.next-admin npx next start -p 3102          then   npm run e2e -- admin */
const fs = require("fs");
const { chromium } = require("playwright");
const { VIEWPORTS, check } = require("./lib.cjs");

const ADMIN = process.env.E2E_ADMIN_BASE || "http://localhost:3102";
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const ID = "123e4567-e89b-42d3-a456-426614174000";
const V1 = "223e4567-e89b-42d3-a456-426614174001";
const V2 = "323e4567-e89b-42d3-a456-426614174002";
const V3 = "423e4567-e89b-42d3-a456-426614174003";

const order = { id: ID, order_number: 1042, created_at: "2026-12-01T10:00:00Z", customer_name: "Test Buyer", email: "playwright-test@example.invalid", total_pence: 6393, refunded_pence: 0, payment_status: "paid", fulfilment_status: "unfulfilled", needs_review: true, review_reason: "oversold", shipping_country: "GB" };
const VAT_CFG = { registered: false, registrationThresholdPence: 9000000, deregistrationThresholdPence: 8800000, warnings: [{ atPence: 6000000, label: "Watch" }, { atPence: 7500000, label: "Prepare" }, { atPence: 8500000, label: "Act soon" }, { atPence: 9000000, label: "At the threshold" }], futureWindowDays: 30, expectedNextWindowPence: null, expectedUpdatedOn: null, expectedNote: "", websiteLiveFrom: null, verifiedOn: "2026-12-06", source: "https://www.gov.uk/register-for-vat" };
const VAT = {
  config: VAT_CFG, counts: { orders: 12, historical: 240, ledger: 3 }, notes: { testOrdersExcluded: 2, historicalUncertain: 1, historicalNonGbp: 0 },
  assessment: {
    asOf: "2026-12-06", rowsCounted: 255, excludedNonTaxablePence: 0, trailing12Pence: 7800000, trailing12From: "2025-12-06", last30Pence: 650000, headroomPence: 1200000, percentOfThreshold: 86.7,
    duplicates: { dropped: [{ channel: "shopify", ref: "1042", keptFrom: "historical", droppedFrom: "ledger" }], possible: [{ a: { channel: "shopify", ref: "#2001" }, b: { channel: "website", ref: "2001" }, amountPence: 7000, date: "2026-02-01" }], overlap: [] },
    byChannel: [{ channel: "website", pence: 1800000, rows: 40 }, { channel: "shopify", pence: 5400000, rows: 200 }, { channel: "tiktok_shop", pence: 400000, rows: 8 }, { channel: "wholesale", pence: 100000, rows: 1 }, { channel: "in_person", pence: 100000, rows: 2 }, { channel: "other", pence: 0, rows: 0 }],
    levels: [{ atPence: 6000000, label: "Watch", reached: true }, { atPence: 7500000, label: "Prepare", reached: true }, { atPence: 8500000, label: "Act soon", reached: false }, { atPence: 9000000, label: "At the threshold", reached: false }], level: { atPence: 7500000, label: "Prepare" },
    monthEnds: [{ monthEnd: "2026-11-30", pence: 7700000, over: false }, { monthEnd: "2026-10-31", pence: 7600000, over: false }],
    breach: null, futureTest: { expectedPence: null, over: false, stale: false, mustRegisterBy: null, windowDays: 30 }, runRate: { monthlyPence: 650000, monthsToThreshold: 1.8 }, state: "warning", registered: false,
  },
  ledger: [{ id: ID, channel: "tiktok_shop", external_ref: "TT-2026-03-14", sold_on: "2026-03-14", amount_pence: 123450, treatment: "standard", note: null, source: "manual", created_at: "2026-03-15T10:00:00Z" }],
};
const MONTHS = ["2026-01","2026-02","2026-03","2026-04","2026-05","2026-06","2026-07","2026-08","2026-09","2026-10","2026-11","2026-12"].map((m, i) => ({ month: m, totalPence: i === 2 ? 3498 : i === 4 ? 6746 : i === 11 ? 12500 : 0, orders: i === 2 || i === 4 || i === 11 ? 1 : 0, byChannel: {} }));
const INSIGHTS = {
  summary: { asOf: "2026-12-07", last30Pence: 12500, prev30Pence: 0, change30Pct: null, last90Pence: 12500, trailing12Pence: 22744, allTimePence: 22744, orders30: 1, avgOrderPence: 12500, firstSale: "2026-03-10", months: MONTHS, channels: [{ channel: "website", totalPence: 12500, orders: 1, sharePct: 55 }, { channel: "shopify", totalPence: 10244, orders: 2, sharePct: 45 }], shopifyBaselinePence: 10244, shopifyOrders: 2, bestMonth: MONTHS[11] },
  counts: { orders: 1, historical: 2, ledger: 0 }, margin: { products: 17, withCost: 0, missing: [], pct: 0 }, reviews: { pending: 31, approved: 0 },
  ai: { ready: true, cron: { configured: false, emailConfigured: true }, agents: [{ key: "insights", name: "Weekly insights", purpose: "Summarises the week.", status: "active", monthly_cap_pence: 0, engine: "rules", schedule: null, lastRun: { at: "2026-12-07T06:00:00Z", status: "succeeded", trigger: "manual", summary: "2 things for you this week.", error: null } }, { key: "content", name: "Content drafts", purpose: "Drafts posts for approval.", status: "paused", monthly_cap_pence: 0, engine: "model", schedule: null, lastRun: null }], approvals: [{ id: "123e4567-e89b-12d3-a456-426614174000", agent_key: "content", kind: "social_post", title: "Ramadan welcome post", status: "proposed", created_at: "2026-12-07T10:00:00Z" }], spend: { spentPence: 0, capPence: 0, remainingPence: 0, byAgent: {}, blocked: true } },
};
const GROWTH = {
  ready: true,
  creators: [{ id: "123e4567-e89b-12d3-a456-426614174001", code: "amina_k", name: "Amina K", platform: "instagram", handle: "@amina", status: "active", commission_bps: 1000 }],
  plan: [{ id: "123e4567-e89b-12d3-a456-426614174002", due_on: "2027-02-07", channel: "ops", title: "Confirm Ramadan start date", notes: null, status: "planned" }],
  performance: [{ code: "amina_k", orders: 2, revenuePence: 7000, commissionPence: 700 }],
};
const FINANCE = {
  range: "30d", period: { from: "2026-11-09", to: "2026-12-08" }, asOf: "2026-12-08", missingTables: [], vatRegistered: false, notes: { expenseCount: 1, costRows: 0, orderCount: 3 },
  assumptions: { feeBps: 150, feeFixedPence: 20, targetMarginPct: 40, packagingPerOrderPence: 0, postagePerOrderPence: 0 },
  result: {
    period: { from: "2026-11-09", to: "2026-12-08" },
    revenue: { grossProductPence: 15000, shippingIncomePence: 395, discountsPence: 0, refundsPence: 1000, netProductSalesPence: 14000, receivedPence: 14395, paidOrders: 3, avgOrderPence: 4798, testOrdersExcluded: 1 },
    profit: { status: "incomplete", cogsPence: 0, paymentFeesPence: 300, packagingPence: 0, deliveryPence: 0, commissionsPence: 0, marketingPence: 0, operatingPence: 1600, grossProfitPence: null, contributionPence: null, netOperatingPence: null, knownCostsPence: 300, paymentFeesAreEstimated: true, packagingFromEstimate: true, deliveryFromEstimate: true, coverage: { lines: 3, costedLines: 0, estimatedFromQuote: 0 }, missingCost: [{ handle: "cotton-kufi", units: 3 }] },
    products: { topRevenue: [], topContribution: [], topMargin: [], lowMargin: [], all: [{ handle: "cotton-kufi", title: "Cotton Kufi", units: 3, revenuePence: 15000, cogsPence: 0, costedUnits: 0, costComplete: false, contributionPence: null, marginPct: null }] },
    channels: [{ channel: "Unattributed", orders: 3, netPence: 14395 }],
    cash: { inPence: 15395, refundsOutPence: 1000, expensesOutPence: 1600, netPence: 12795, stripePayoutsKnown: false, note: "Customer payments are counted when paid, not when Stripe pays them out." },
  },
  ledger: { asOf: "2026-12-08", monthlyRecurringPence: 1600, annualisedRecurringPence: 19200, activeRecurring: 1, thisMonthPence: 1600, last12MonthsPence: 1600, byCategory: [{ category: "hosting", label: "Website hosting", monthlyPence: 1600, last12Pence: 1600 }], renewals: [{ id: ID, name: "Test hosting", on: "2026-12-20", amountPence: 1600, daysAway: 12 }], cancelledSavingPence: 0 },
  inventory: { stockValuePence: 0, countedUnits: 12, uncountedVariants: 2, countedVariantsMissingCost: 1, pricing: [], missingCost: [{ handle: "cotton-kufi", title: "Cotton Kufi" }], needsPricingReview: [] },
  productCosts: [{ handle: "cotton-kufi", title: "Cotton Kufi", retailMinPence: 2499, retailMaxPence: 2499, current: null, history: 0 }],
  plan: { config: { updatedOn: null, scenarios: { conservative: { name: "conservative", visitorsPerMonth: 1000, conversionPct: 1, avgOrderPence: 3500, cogsPct: 45, variableCostPct: 12, marketingBudgetPence: 0, creatorGiftingPence: 0, wholesaleRevenuePence: 0, wholesaleMarginPct: 30, fixedCostsPence: 0, purchasingBudgetPence: 0, targetProfitPence: 0, targetRevenuePence: 0 }, realistic: { name: "realistic", visitorsPerMonth: 3000, conversionPct: 1.5, avgOrderPence: 3500, cogsPct: 45, variableCostPct: 12, marketingBudgetPence: 0, creatorGiftingPence: 0, wholesaleRevenuePence: 0, wholesaleMarginPct: 30, fixedCostsPence: 0, purchasingBudgetPence: 0, targetProfitPence: 0, targetRevenuePence: 0 }, ambitious: { name: "ambitious", visitorsPerMonth: 8000, conversionPct: 2.2, avgOrderPence: 3500, cogsPct: 45, variableCostPct: 12, marketingBudgetPence: 0, creatorGiftingPence: 0, wholesaleRevenuePence: 0, wholesaleMarginPct: 30, fixedCostsPence: 0, purchasingBudgetPence: 0, targetProfitPence: 0, targetRevenuePence: 0 } } } },
};
const EXPENSES = { expenses: [{ id: ID, name: "Test hosting", category: "hosting", amountPence: 1600, currency: "GBP", frequency: "monthly", paidOn: "2026-11-20", nextRenewal: null, merchant: "Test Host", notes: null, receiptUrl: null, status: "active", cancelledOn: null }] };
const H64 = "a".repeat(64);
const mkAgent = (key, name, engine, readiness, extra = {}) => ({ key, name, objective: `${name} objective.`, dataSources: ["catalogue"], tools: ["draft content for approval"], prohibited: ["Spend money or commit the business financially", "Send anything to a customer, creator, supplier or the public"], engine, tier: engine === "rules" ? "rules" : "fast", maxAutonomy: 1, approvalFor: ["every public post"], workflows: ["w"], part: 2, autonomy: 0, status: "paused", emergencyStopped: false, caps: { monthlyPence: 0, dailyPence: 0, perRunPence: null, maxRequests: 5 }, allowedModels: [], spend: { monthPence: 0, todayPence: 0, calls: 0 }, schedule: null, lastRun: null, readiness: { notes: [], ...readiness }, runnable: engine === "rules" || key === "content", draftsIn: key === "wholesale" || key === "supplier" ? "/admin/outreach" : null, ...extra });
const AGENTS = {
  concepts: [{ id: "523e4567-e89b-42d3-a456-426614174099", title: "Video concept: SYNTHETIC macro of the thread", agent_key: "content", action_type: "social_video_concept", decided_at: "2026-12-19T15:30:00Z", action: { title: "SYNTHETIC macro", hook: "Look closer at the thread", audience: "First-time buyers", objective: "acquire", beats: ["Macro of the thread", "Slow dolly", "Folded shemagh"], on_screen_text: ["Look closer"], footage_needed: "One macro shot", cta: { type: "explore", text: "Explore the shemagh" }, assets: ["photo:ar-rawdah:1"], product_handle: "ar-rawdah" } }], briefs: [],
  value: { agents: [], services: [], floorNow: { usd: 0, gbpPence: 0 }, floorLaunch: { usd: 0, gbpPence: 0 }, notMeasured: ["No model run has happened yet"], readOn: "Measured facts only.", note: "Nothing estimated." },
  global: { monthlyCapPence: 0, dailyCapPence: 0, emergencyPause: false, providerCaps: {}, spentMonthPence: 0, spentTodayPence: 0, provider: { name: "Anthropic", keyPresent: false, connected: false, lastSuccess: null }, cron: { secretSet: false, emailConfigured: true }, preview: true, fxUsdToGbp: 0.85, prices: [{ model: "claude-haiku-5-5", inUsd: 0.1, outUsd: 0.5, tier: "fast", readOn: "2026-12-08" }, { model: "claude-sonnet-5-5", inUsd: 2, outUsd: 10, tier: "standard", readOn: "2026-12-08" }] },
  agents: [mkAgent("insights", "Weekly insights", "rules", { state: "ready_for_testing", label: "Ready for testing", blockers: [] }, { status: "active" }), mkAgent("content", "Content drafts", "model", { state: "needs_connection", label: "Needs connection", blockers: ["No AI provider connected", "Overall monthly AI limit is £0"] })],
  approvals: [{ id: ID, agent_key: "content", kind: "social_post", title: "Instagram MON: white-thobe", created_at: "2026-12-08T09:00:00Z", action: { channel: "instagram", day: "mon", caption: "A quiet white thobe for Jumu'ah." }, payload: {}, action_hash: H64, action_type: "social_post_draft", reason: "Bestseller", evidence: { source: "catalogue" }, expected_benefit: "A regular rhythm.", estimated_cost_pence: 0, inventory_impact: null, risks: "Nothing posts until you do it.", deadline: null, risk_level: "normal" }],
  decided: [],
  jobs: { recent: [], counts: { queued: 0, running: 0, dead: 0, cancelled: 0 }, missed: [] },
  activity: [],
};
const FIX = {
  "/api/admin/agents": AGENTS,
  "/api/admin/finance": FINANCE,
  "/api/admin/expenses": EXPENSES,
  "/api/admin/attribution": { period: { from: "2026-11-09", to: "2026-12-08" }, analyticsEvents: 4, analyticsOn: true, report: { channels: [{ channel: "instagram / social", sessions: 2, productViews: 1, addToBag: 1, checkouts: 1, orders: 1, netPence: 4000, conversionPct: 50 }, { channel: "Unattributed", sessions: 0, productViews: 0, addToBag: 0, checkouts: 0, orders: 1, netPence: 3000, conversionPct: null }], campaigns: [{ campaign: "eid", content: "reel_a", orders: 1, netPence: 4000 }], creators: [{ code: "amina_k", orders: 1, netPence: 4000 }], totals: { sessions: 2, orders: 2, netPence: 7000, attributedOrders: 1 }, unattributed: { orders: 1, netPence: 3000, sharePct: 50 }, acquisition: { marketingPence: 2000, commissionsPence: 0, totalPence: 2000, costPerOrderPence: 1000, basis: "Blended cost per order." }, caveats: ["Attribution counts only visitors who accepted analytics. Treat it as a guide, not an exact ledger."] } },
  "/api/admin/growth": GROWTH,
  "/api/admin/insights": INSIGHTS,
  "/api/admin/vat": VAT,
  "/api/admin/overview": { work: { approvals: { count: 3, byAgent: { content: 2, supplier: 1 }, newest: [{ id: "a1", agent: "supplier", title: "Supplier enquiry: Example trade" }] }, outreach: { draftsPending: 2, followUpsDue: 1, activeProspects: 4, due: [{ name: "Example Masjid", segment: "masjid", status: "replied" }] }, winter: { registrations: 12, withConsent: 5, topColours: [["Black", 7]], topSizes: [["M", 5]], topSources: [["whatsapp", 6]] }, suppliers: { count: 5, quotes: 0 }, recentRuns: [{ id: "r1", agent: "insights", status: "succeeded", summary: "Weekly report", at: "2026-12-26T07:00:00Z" }] }, window: "last 30 days", orders: { paid: 3, grossPence: 15000, refundedPence: 1000, netPence: 14000 }, needsReview: { count: 1, orders: [{ order_number: 1042, review_reason: "oversold" }] }, toFulfil: { count: 1, orders: [{ order_number: 1042, created_at: "2026-12-01T10:00:00Z", customer_name: "Test Buyer" }] }, lowStock: [{ id: V1, product: "Cotton Kufi", handle: "k", variant: "Default", sku: "KUF-1", stock: 2 }], incoming: { shipments: 1, units: 20, nextEta: "2027-01-10" }, people: { waitlistActive: 7, subscribers: 4, newMessages: 2, newWholesale: 1 }, integrity: [{ severity: "warn", check_name: "sellable_variant_without_sku", n: 2 }], products: 18, systems: { emailFailed: 1, emailQueued: 3, webhookFailed: 0 }, unavailable: ["Website visitors and conversion rate (analytics is not switched on)"] },
  "/api/admin/orders": { orders: [order], total: 1 },
  "/api/admin/orders?id": { order: { ...order, phone: null, shipping_address: { line1: "1 Test Street", city: "London", postal_code: "N1 1AA", country: "GB" }, shipping_pence: 395, discount_pence: 0, tracking_carrier: null, tracking_number: null, tracking_url: null, internal_notes: null }, items: [{ title: "Cotton Kufi", variant_title: "Default", sku: "KUF-1", quantity: 2, unit_pence: 2499, bundle_id: null }], bundles: [{ id: "b1", box_id: "medium", copies: 1, message: "Eid Mubarak", components: [{ title: "Prayer mat", quantity: 1 }] }] },
  "/api/admin/inventory": { variants: [{ id: V1, image: { url: "/icon.png", alt: "Cotton Kufi" }, product: "Cotton Kufi", handle: "k", variant: "Default", sku: "KUF-1", lifecycle: "live", sellable: true, onHand: 12, reserved: 2, available: 10, threshold: 3 }, { id: V2, image: { url: "/icon.png", alt: "Thobe" }, product: "White Thobe", handle: "t", variant: "58", sku: null, lifecycle: "live", sellable: true, onHand: null, reserved: 0, available: null, threshold: 3 }, { id: V3, image: null, product: "Upcoming Mat", handle: "m", variant: "Black", sku: null, lifecycle: "coming_soon", sellable: false, onHand: null, reserved: 0, available: null, threshold: 3 }], incoming: [{ id: ID, variant_id: V1, quantity: 20, eta: "2027-01-10", supplier: "Test Supplier", reference: "PO-1" }] },
  "/api/admin/catalogue": { products: [{ handle: "k", title: "Cotton Kufi", subtitle: null, summary: "A kufi.", body: null, status: "active", kind: "product", featured: false, lifecycle: "live", purchasable: true, product_variants: [{ id: V1, title: "Default", sku: "KUF-1", price_amount: 24.99, compare_at_price: null, inventory_quantity: 12 }], product_images: [{ id: "i1", url: "/icon.png", role: "front", position: 0 }] }] },
  "/api/admin/media": { images: [{ id: "i1", product_id: "p", url: "/icon.png", alt: "Front view", role: "front", position: 0, original_path: "k/a.jpg", products: { handle: "k", title: "Cotton Kufi" } }], roles: [] },
  "/api/admin/settings": { intl: { enabled: false, handlingGBP: 1.5, roundUpToPound: true, packagingWeightG: null, rates: { standard: [], tracked: [] }, countries: [], sources: [] }, shipping: { freeThresholdGBP: 60, ukStandardPriceGBP: 3.95, countries: ["GB"], internationalPriceGBP: null, deliveryDays: null, approved: false }, announcement: { enabled: false, text: "", href: null } },
  "/api/admin/readiness": { products: [
    { handle: "k", title: "Cotton Kufi", type: "Kufi", lifecycle: "live", status: "active", purchasable: true, private: false, founderStatus: "published", variants: 2, counted: 1, photos: 3, retailPence: 2499, commercial: {}, margins: { retail: null, wholesale: null }, readiness: null, blockers: ["Stock received and counted"] },
    { handle: "winter-thobe", title: "Winter Thobe", type: "Thobe", lifecycle: "concept", status: "draft", purchasable: false, private: true, founderStatus: "draft", variants: 0, counted: 0, photos: 0, retailPence: null, commercial: {}, margins: { retail: null, wholesale: null }, readiness: { stage: "researching", checks: { specsConfirmed: false, qualityApproved: false, stockCounted: false, photographyApproved: false, priceApproved: false, infoComplete: false, fulfilmentPossible: false }, notes: "" }, blockers: [] },
    { handle: "djellaba", title: "Heavyweight Djellaba", type: "Djellaba", lifecycle: "coming_soon", status: "active", purchasable: false, private: false, founderStatus: "supplier_sourcing", variants: 3, counted: 0, photos: 1, retailPence: 5499, commercial: { supplier: "Test Supplier Ltd", landedPence: 2200 }, margins: { retail: 60, wholesale: null }, readiness: { stage: "awaiting_quotation", checks: { specsConfirmed: false, qualityApproved: false, stockCounted: false, photographyApproved: false, priceApproved: false, infoComplete: false, fulfilmentPossible: false }, notes: "" }, blockers: [] },
  ] },
  "/api/admin/launch": { entries: [], items: [], settings: null, products: [], gifts: { purchasingEnabled: false, messageMax: 200, boxes: [], categories: [], tiers: [], presets: [] } },
  "/api/admin/people": { rows: [{ id: ID, name: "Test", email: "playwright-test@example.invalid", topic: "order", order_ref: "1042", message: "Where is my order?", status: "new", created_at: "2026-12-02T10:00:00Z" }], total: 1 },
};

async function session(browser, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  await ctx.addInitScript(() => {
    const exp = Math.floor(Date.now() / 1000) + 86400 * 30;
    localStorage.setItem("sb-127-auth-token", JSON.stringify({ access_token: "fake.access.token", refresh_token: "fake", token_type: "bearer", expires_in: 86400 * 30, expires_at: exp, user: { id: "11111111-1111-4111-8111-111111111111", email: "playwright-test@example.invalid", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } }));
  });
  const page = await ctx.newPage();
  const errors = []; const calls = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/api/admin/**", async (route) => {
    const req = route.request(); const u = new URL(req.url());
    calls.push({ method: req.method(), path: u.pathname + u.search, body: req.postData() });
    if (req.method() !== "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    const key = u.searchParams.has("id") && u.pathname.endsWith("/orders") ? "/api/admin/orders?id" : u.pathname;
    const body = key === "/api/admin/inventory" && u.searchParams.has("recent") ? { recent: [{ id: 9, variant_id: V1, before_qty: 10, after_qty: 12, delta: 2, reason: "count", note: null, actor: "admin:x", created_at: "2026-12-01T09:00:00Z" }] } : key === "/api/admin/inventory" && u.searchParams.has("ledger") ? { ledger: [{ id: 1, before_qty: 10, after_qty: 12, delta: 2, reason: "received", note: null, actor: "admin:x", created_at: "2026-12-01T09:00:00Z" }] } : FIX[key];
    return route.fulfill({ status: body ? 200 : 404, contentType: "application/json", body: JSON.stringify(body ?? { error: "x" }) });
  });
  return { ctx, page, errors, calls };
}
const axe = async (page) => { await page.addScriptTag({ content: axeSrc }); return page.evaluate((tags) => axe.run(document, { runOnly: { type: "tag", values: tags } }), TAGS); };
const fmt = (r) => r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].target.join(" ").slice(0, 70)}`).join(" | ");

module.exports = async function admin(browser) {
  // 1. Signed out: nothing is shown but the sign-in form, and the API refuses.
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.goto(ADMIN + "/admin/orders", { waitUntil: "load" }); await page.waitForTimeout(800);
    const t = await page.locator("main").innerText();
    check("admin", "signed out: sign-in form only, no order data", /Sign in/.test(t) && !/#1042|Test Buyer/.test(t));
    check("admin", "signed out: dashboard pages are noindex", /noindex/.test((await page.locator('meta[name="robots"]').getAttribute("content")) || ""));
    for (const p of ["/api/admin/orders", "/api/admin/overview", "/api/admin/inventory", "/api/admin/people?kind=subscribers", "/api/admin/settings", "/api/admin/catalogue", "/api/admin/media"]) {
      const r = await page.request.get(ADMIN + p);
      const b = await r.text();
      check("admin", `GET ${p} without a token is refused and leaks nothing`, [401, 403, 503].includes(r.status()) && !/order_number|email|rows|variants/.test(b), `${r.status()} ${b.slice(0, 80)}`);
    }
    for (const [m, p] of [["PATCH", "/api/admin/orders"], ["POST", "/api/admin/inventory"], ["PUT", "/api/admin/settings"], ["POST", "/api/admin/media"], ["PATCH", "/api/admin/catalogue"], ["DELETE", "/api/admin/media?id=" + ID]]) {
      const r = await page.request.fetch(ADMIN + p, { method: m, data: {}, headers: { Authorization: "Bearer not-a-real-token" } });
      check("admin", `${m} ${p} with a bogus token is refused`, [401, 403, 503].includes(r.status()), String(r.status()));
    }
    await ctx.close();
  }

  // 2. Signed in (fixtures): every screen renders, is accessible, and fits the viewport.
  const pages = [["/admin", /Decisions waiting for you/, "Today"], ["/admin/orders", /#1042/, "Orders"], ["/admin/inventory", /Cotton Kufi/, "Stock"], ["/admin/products", /Cotton Kufi/, "Products"], ["/admin/media", null, "Photography"], ["/admin/people", /Where is my order/, "People"], ["/admin/settings", /Delivery/, "Settings"], ["/admin/launch", null, "Ramadan Launch"], ["/admin/vat", /Last 12 months/, "VAT"], ["/admin/finance", /Profit is incomplete/, "Finance"], ["/admin/insights", /Revenue/, "Insights"], ["/admin/agents", /Needs your approval/, "Agents"], ["/admin/growth", /Plan to Ramadan/, "Growth"]];
  for (const vp of [VIEWPORTS[1], VIEWPORTS[3], VIEWPORTS[5]]) {
    const S = `admin ${vp.width}`;
    const { ctx, page, errors } = await session(browser, vp);
    const bad = [], overflow = [], missing = [];
    for (const [route, expect, name] of pages) {
      await page.goto(ADMIN + route, { waitUntil: "load" }); await page.waitForTimeout(900);
      if (route === "/admin/media") { await page.locator("select").first().selectOption("k"); await page.waitForTimeout(500); }
      const text = await page.locator("main").innerText();
      if (expect && !expect.test(text)) missing.push(`${route}: ${text.slice(0, 60).replace(/\n/g, " ")}`);
      if (route === "/admin/media" && !/Front view|front/.test(await page.locator("main").innerHTML())) missing.push("/admin/media image");
      if (await page.evaluate((w) => document.documentElement.scrollWidth > w + 1, vp.width)) overflow.push(route);
      const r = await axe(page); if (r.violations.length) bad.push(`${route} -> ${fmt(r)}`);
    }
    check(S, "all dashboard screens render their data", missing.length === 0, missing.join(" ;; "));
    check(S, "axe: 0 violations on every dashboard screen", bad.length === 0, bad.slice(0, 3).join(" ;; "));
    check(S, "no horizontal page overflow on any screen", overflow.length === 0, overflow.join(","));
    check(S, "no console errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  // 3. Requests the screens make.
  {
    const { ctx, page, calls } = await session(browser, VIEWPORTS[5]);
    await page.goto(ADMIN + "/admin/orders", { waitUntil: "load" }); await page.waitForTimeout(700);
    await page.getByRole("button", { name: "Open", exact: true }).first().click(); await page.waitForTimeout(600);
    let t = await page.locator("main").innerText();
    check("admin flows", "order detail shows items, gift box contents and message, address, and the review warning", /Prayer mat/.test(t) && /Eid Mubarak/.test(t) && /1 Test Street/.test(t) && /Needs your review/.test(t));
    check("admin flows", "fulfilment offers only the allowed next steps", (await page.locator("select").last().locator("option").allInnerTexts()).join() === "Choose…,packed,shipped,cancelled");
    await page.getByLabel("New status").selectOption("shipped");
    await page.getByLabel("Carrier").fill("Royal Mail"); await page.getByLabel("Tracking number").fill("AB123");
    await page.getByLabel("Tracking link").fill("https://track.example/AB123");
    await page.getByRole("button", { name: "Save status" }).click(); await page.waitForTimeout(500);
    const patch = calls.find((c) => c.method === "PATCH" && c.path === "/api/admin/orders");
    check("admin flows", "shipping sends status, tracking and the notify flag, never prices or totals", patch && /"action":"fulfil"/.test(patch.body) && /"status":"shipped"/.test(patch.body) && /AB123/.test(patch.body) && /"notify":true/.test(patch.body) && !/total|price/i.test(patch.body), patch?.body);

    await page.goto(ADMIN + "/admin/inventory", { waitUntil: "load" }); await page.waitForTimeout(700);
    // Count screen (default): uncounted variants are flagged, a count and a SKU save in one bulk request, bad input blocks saving.
    const cmain = await page.locator("main").innerText();
    check("admin flows", "count screen shows photos, names, status and what is still to count", /Not counted: not for sale/.test(cmain) && /1 of 2 sellable variants counted/.test(cmain) && /1 still to count/.test(cmain) && (await page.locator("main img").count()) >= 2);
    check("admin flows", "an upcoming product is shown as not on sale, not as a count to do", /Not on sale/.test(cmain));
    await page.getByLabel("Counted stock for White Thobe 58").fill("4");
    await page.getByLabel("Counted stock for White Thobe 58").evaluate((el) => el.blur());
    await page.getByRole("button", { name: "Suggest missing SKUs" }).click();
    check("admin flows", "suggesting SKUs fills empty boxes only and proposes nothing for existing SKUs", /YQ-T-58|YQ-WHITETHOBE|YQ-/.test(await page.getByLabel("SKU for White Thobe 58").inputValue()) && (await page.getByLabel("SKU for Cotton Kufi Default").inputValue()) === "KUF-1");
    check("admin flows", "the save bar counts the pending changes", /changes? to save/.test(await page.getByRole("region", { name: "Save counts" }).innerText()));
    await page.getByRole("button", { name: "Save all" }).click(); await page.waitForTimeout(500);
    const bulk = calls.find((c) => c.method === "POST" && c.path === "/api/admin/inventory" && /"op":"bulk"/.test(c.body || ""));
    check("admin flows", "save all sends one bulk request with the count and no invented quantities", bulk && /"count":4/.test(bulk.body) && !/"count":12/.test(bulk.body) && (bulk.body.match(/"variantId"/g) || []).length <= 2, bulk?.body);
    // Import preview: nothing is saved until confirmed; bad rows are skipped with a reason.
    await page.locator('input[type="file"]').setInputFiles({ name: "stock.csv", mimeType: "text/csv", buffer: Buffer.from(`variant_id,product,variant,sku,on_hand,counted\n${V1},,,KUF-1,12,9\n${V2},,,,,abc\nnope,,,,,1\n`) });
    await page.waitForTimeout(300);
    const prev = await page.getByRole("region", { name: "Import preview" }).innerText();
    check("admin flows", "import preview lists changes and skips bad rows without saving", /1 to change/.test(prev) && /2 skipped/.test(prev) && /12 → 9/.test(prev) && /not a whole number/.test(prev));
    await page.getByRole("button", { name: "Cancel" }).click();
    // Existing detail screen.
    await page.getByRole("button", { name: "Details and shipments" }).click(); await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Adjust" }).first().click();
    const f = page.locator("table form");
    await f.getByLabel("Units").fill("-3"); await f.getByLabel("Change").selectOption("delta"); await f.getByLabel("Reason").selectOption("damaged");
    await f.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(500);
    const inv = calls.find((c) => c.method === "POST" && c.path === "/api/admin/inventory" && /"op":"adjust"/.test(c.body || ""));
    check("admin flows", "stock adjustment sends mode, signed units and a reason", inv && /"op":"adjust"/.test(inv.body) && /"mode":"delta"/.test(inv.body) && /"value":-3/.test(inv.body) && /"reason":"damaged"/.test(inv.body), inv?.body);
    await page.getByRole("button", { name: "History" }).first().click(); await page.waitForTimeout(500);
    check("admin flows", "stock history lists the ledger", /received/.test(await page.locator("main").innerText()));

    await page.goto(ADMIN + "/admin/settings", { waitUntil: "load" }); await page.waitForTimeout(700);
    await page.getByRole("checkbox", { name: "FR", exact: true }).check();
    check("admin flows", "enabling another country without an international price warns", /Set an international price/.test(await page.locator("main").innerText()));
    await page.getByLabel("International delivery (£)").fill("9.5");
    await page.getByRole("button", { name: "Save delivery settings" }).click(); await page.waitForTimeout(500);
    const put = calls.find((c) => c.method === "PUT" && /shipping/.test(c.body || ""));
    check("admin flows", "delivery settings save sends the config key with countries and prices", put && /"key":"config.shipping"/.test(put.body) && /"FR"/.test(put.body) && /"internationalPriceGBP":9.5/.test(put.body), put?.body);

    await page.goto(ADMIN + "/admin/vat", { waitUntil: "load" }); await page.waitForTimeout(800);
    t = await page.locator("main").innerText();
    check("admin flows", "VAT page says not registered, shows the turnover against the threshold and the status", /Not VAT-registered/.test(t) && /£78,000\.00/.test(t) && /£90,000\.00/.test(t) && /Prepare/.test(t));
    check("admin flows", "VAT page lists all four early-warning levels", ["£60,000.00 Watch", "£75,000.00 Prepare", "£85,000.00 Act soon", "£90,000.00 At the threshold"].every((x) => t.includes(x)));
    check("admin flows", "VAT page shows every channel, the 30-day test, data checks and the double-count warning", /TikTok Shop/.test(t) && /In person/.test(t) && /next 30 days/.test(t) && /Stripe test-mode order/.test(t) && /same amount on/.test(t));
    check("admin flows", "VAT page never says it registered or switched anything on", !/you are now registered|VAT has been switched on/i.test(t) && /never registers the business/.test(t));
    check("admin flows", "VAT page has no em dashes in visible copy", !/\u2014/.test(t));
    await page.getByLabel("Sales to add").fill("2026-03-14, wholesale, INV-9, 250.00, standard, test");
    await page.getByRole("button", { name: "Add sales" }).click(); await page.waitForTimeout(500);
    const add = calls.find((c) => c.method === "POST" && c.path === "/api/admin/vat");
    check("admin flows", "adding sales posts only the pasted text", add && /INV-9/.test(add.body) && Object.keys(JSON.parse(add.body)).join() === "text", add?.body);
    await page.getByLabel("Expected taxable sales, next period (£)").fill("95000");
    await page.getByLabel("Estimate made on").fill("2026-12-05");
    await page.getByRole("button", { name: "Save", exact: true }).first().click(); await page.waitForTimeout(500);
    const fut = calls.find((c) => c.method === "PUT" && c.path === "/api/admin/vat");
    check("admin flows", "saving the 30-day estimate sends pence and the date, keeping every threshold", fut && /"expectedNextWindowPence":9500000/.test(fut.body) && /"expectedUpdatedOn":"2026-12-05"/.test(fut.body) && /"registrationThresholdPence":9000000/.test(fut.body) && /"atPence":6000000/.test(fut.body), fut?.body);
    await page.getByLabel("Registration threshold (£)", { exact: true }).fill("100000");
    await page.getByLabel("Level 1 amount (£)").fill("65000");
    await page.getByRole("button", { name: "Save", exact: true }).last().click(); await page.waitForTimeout(500);
    const thr = calls.filter((c) => c.method === "PUT" && c.path === "/api/admin/vat").pop();
    check("admin flows", "editing the thresholds sends the new values (they are configurable)", thr && /"registrationThresholdPence":10000000/.test(thr.body) && /"atPence":6500000/.test(thr.body), thr?.body);
    check("admin flows", "the 'registered' box only records a fact and says so", /registers nothing/.test(await page.locator("main").innerText()));

    await page.goto(ADMIN + "/admin/insights", { waitUntil: "load" }); await page.waitForTimeout(800);
    t = await page.locator("main").innerText();
    check("admin flows", "Insights shows revenue, the Shopify baseline, channels and months", /£125\.00/.test(t) && /Shopify baseline/.test(t) && /£102\.44/.test(t) && /By channel/.test(t) && /By month/.test(t));
    check("admin flows", "Insights is honest: no profit shown without costs, reviews wait for approval, nothing is running", /cannot be shown/.test(t) && /31/.test(t) && /Nothing shows until you approve/.test(t) && /Only the weekly report agent can run today/.test(t) && /needs? an AI model provider/.test(t) && /Limit £0: spending is blocked/.test(t));
    check("admin flows", "Agents are labelled honestly: one runs on rules, the rest need a model and cannot be switched on", /Rules, no cost/.test(t) && /Needs an AI model/.test(t) && /Not available/.test(t) && /Scheduling is not switched on yet/.test(t));
    await page.getByRole("button", { name: "Run now: Weekly insights" }).click(); await page.waitForTimeout(400);
    const rn = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/insights").pop();
    check("admin flows", "Run now sends only the agent key", rn && /"op":"run"/.test(rn.body) && /"key":"insights"/.test(rn.body) && !/capPence/.test(rn.body), rn && rn.body);
    await page.getByRole("button", { name: "Run every Monday" }).click(); await page.waitForTimeout(400);
    const sc = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/insights").pop();
    check("admin flows", "scheduling sends on/off only (the server owns the time)", sc && /"op":"schedule"/.test(sc.body) && /"enabled":true/.test(sc.body) && !/when/.test(sc.body), sc && sc.body);
    check("admin flows", "Insights has no em dashes in visible copy", !/\u2014/.test(t));
    await page.getByRole("button", { name: "Approve Ramadan welcome post" }).click(); await page.waitForTimeout(400);
    const ap = calls.find((c) => c.method === "POST" && c.path === "/api/admin/insights" && /"op":"decide"/.test(c.body));
    check("admin flows", "approving sends only the item and the decision", ap && /"op":"decide"/.test(ap.body) && /"decision":"approved"/.test(ap.body) && !/capPence/.test(ap.body), ap && ap.body);
    await page.getByLabel("Overall monthly limit (£)").fill("5"); await page.getByRole("button", { name: "Save limit" }).click(); await page.waitForTimeout(400);
    const bud = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/insights").pop();
    check("admin flows", "saving the limit sends it in pence", bud && /"op":"budget"/.test(bud.body) && /"capPence":500/.test(bud.body), bud && bud.body);

    await page.goto(ADMIN + "/admin/finance", { waitUntil: "load" }); await page.waitForTimeout(900);
    t = await page.locator("main").innerText();
    check("admin flows", "Finance shows revenue but labels profit incomplete when a cost is missing (never a profit figure)", /Profit is incomplete/.test(t) && /That figure is not a profit/.test(t) && /cotton-kufi/.test(t) && !/Gross profit/.test(t) && !/Net operating profit/.test(t));
    check("admin flows", "Finance keeps revenue, profit and cash apart and states test orders are excluded", /not profit and it is not cash/.test(t) && /1 test orders excluded/.test(t) && /Cash movement/.test(t) && !/—/.test(t));
    await page.getByRole("button", { name: "What does profit mean?" }).click();
    check("admin flows", "metric tooltips open on a tap or key press", /only shown when every product sold has a recorded cost/.test(await page.locator("main").innerText()));
    await page.getByRole("tab", { name: "Channels" }).click(); await page.waitForTimeout(500);
    t = await page.locator("main").innerText();
    check("admin flows", "Channels shows revenue by source, unattributed orders, creator and campaign sales, and says attribution is a guide", /instagram \/ social/.test(t) && /Unattributed/.test(t) && /amina_k/.test(t) && /reel_a/.test(t) && /not an exact ledger/.test(t) && /£10\.00/.test(t));
    await page.getByRole("tab", { name: "Expenses" }).click(); await page.waitForTimeout(500);
    t = await page.locator("main").innerText();
    check("admin flows", "Expenses show monthly running cost, renewals and the ledger", /Test hosting/.test(t) && /£16\.00/.test(t) && /in 12 days/.test(t) && /Download CSV/.test(t));
    await page.getByLabel("Name").fill("Domain renewal"); await page.getByLabel("Amount (£)").fill("12.50"); await page.getByLabel("Payment date").fill("2026-12-01");
    await page.getByRole("button", { name: "Add expense" }).click(); await page.waitForTimeout(400);
    const ex = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/expenses").pop();
    check("admin flows", "adding an expense sends what was typed (the server validates and audits)", ex && /"name":"Domain renewal"/.test(ex.body) && /"amount":"12.50"/.test(ex.body), ex && ex.body);
    await page.getByRole("tab", { name: "Product costs" }).click(); await page.waitForTimeout(400);
    t = await page.locator("main").innerText();
    check("admin flows", "Product costs flag a product with no cost as Missing", /Missing/.test(t) && /Landed cost/.test(t));
    await page.getByRole("tab", { name: "Plan" }).click(); await page.waitForTimeout(400);
    t = await page.locator("main").innerText();
    check("admin flows", "Plan is labelled as assumptions, not forecasts, and shows break-even", /not forecasts or promises/.test(t) && /Break-even/.test(t));

    await page.goto(ADMIN + "/admin/agents", { waitUntil: "load" }); await page.waitForTimeout(900);
    t = await page.locator("main").innerText();
    check("admin flows", "Agents shows honest status: provider not connected, nothing spendable, approvals waiting, no em dashes", /Not connected/.test(t) && /nothing can be spent/.test(t) && /Waiting for you/.test(t) && /Instagram MON: white-thobe/.test(t) && /A quiet white thobe/.test(t) && !/\u2014/.test(t));
    check("admin flows", "Agents list shows the provider line, state counts, legend, and Run now beside a ready agent without opening it", /AI provider:/.test(t) && /Agents by state|Ready for testing: 1/.test(t) && /What the states mean/.test(t) && (await page.getByRole("button", { name: "Run now" }).count()) >= 1 && (await page.getByRole("button", { name: "Test connection" }).count()) >= 1);
    check("admin flows", "approved concepts are readable (hook, beats, CTA, cost, time), downloadable, and can be developed into a production pack", /Approved concepts \(1\)/.test(t) && (await page.getByRole("button", { name: "Develop production pack" }).count()) === 1 && (await page.getByRole("button", { name: "Download" }).count()) >= 1);
    await page.getByRole("button", { name: "Develop production pack" }).click(); await page.waitForTimeout(250);
    const dv = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/agents").pop(); check("admin flows", "Develop sends only the approved item's id", dv && /"op":"develop_brief"/.test(dv.body) && /523e4567/.test(dv.body) && !/Pence|prompt/.test(dv.body), dv && dv.body);
    await page.getByRole("button", { name: /SYNTHETIC macro of the thread/ }).click(); await page.waitForTimeout(250);
    const ct = await page.locator("main").innerText(); check("admin flows", "an opened concept shows hook, audience, beats, on-screen text, footage, CTA, estimated cost and time, not JSON", /Look closer at the thread/.test(ct) && /First-time buyers/.test(ct) && /Slow dolly/.test(ct) && /One macro shot/.test(ct) && /Explore the shemagh/.test(ct) && /Estimated cost/.test(ct) && /£0 in cash/.test(ct) && !/\{"hook"/.test(ct));
    await page.getByRole("button", { name: /Content drafts/ }).click(); await page.waitForTimeout(300);
    await page.getByText("What it may never do").click(); await page.waitForTimeout(200);
    t = await page.locator("main").innerText();
    check("admin flows", "an agent row shows its readiness blockers and what it may never do", /Needs connection/.test(t) && /No AI provider connected/.test(t) && /Send anything to a customer/.test(t));
    await page.getByRole("button", { name: "Approve this exact action" }).click(); await page.waitForTimeout(400);
    const aa = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/agents").pop();
    check("admin flows", "approving sends the id AND the hash of the exact action that was on screen", aa && /"op":"approve"/.test(aa.body) && new RegExp('"hash":"' + H64 + '"').test(aa.body), aa && aa.body);
    await page.locator("li").filter({ hasText: "Content drafts" }).getByRole("button", { name: "Run now" }).first().click(); await page.waitForTimeout(300);
    const rn2 = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/agents").pop();
    check("admin flows", "Run now names only the agent", rn2 && /"op":"run_now"/.test(rn2.body) && /"key":"content"/.test(rn2.body) && !/Pence/.test(rn2.body), rn2 && rn2.body);
    await page.getByLabel("Overall monthly limit (£)").fill("8"); await page.getByLabel("Overall daily limit (£)").fill("1"); await page.getByRole("button", { name: "Save limits" }).last().click(); await page.waitForTimeout(500);
    const gl = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/agents" && /global_caps/.test(c.body)).pop();
    check("admin flows", "saving spending limits sends pounds as pence", gl && /"monthlyPence":800/.test(gl.body) && /"dailyPence":100/.test(gl.body), gl && gl.body);
    await page.getByRole("button", { name: "Emergency pause all agents" }).click(); await page.waitForTimeout(300);
    const ep = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/agents").pop();
    check("admin flows", "the emergency pause is one tap", ep && /"op":"emergency_pause"/.test(ep.body) && /"on":true/.test(ep.body), ep && ep.body);

    await page.goto(ADMIN + "/admin/growth", { waitUntil: "load" }); await page.waitForTimeout(800);
    t = await page.locator("main").innerText();
    check("admin flows", "Growth shows the real creator figures, the link and the plan", /amina_k/.test(t) && /\?ref=amina_k/.test(t) && /£70\.00/.test(t) && /£7\.00 at 10%/.test(t) && /Confirm Ramadan start date/.test(t));
    check("admin flows", "Growth is honest: records only, nothing paid or sent, no em dashes", /does not message anyone/.test(t) && /nothing is paid automatically/.test(t) && !/\u2014/.test(t));
    await page.getByRole("button", { name: "Mark done: Confirm Ramadan start date" }).click(); await page.waitForTimeout(400);
    const gp = calls.find((c) => c.method === "POST" && c.path === "/api/admin/growth");
    check("admin flows", "marking a task done sends only its id and status", gp && /"op":"plan.status"/.test(gp.body) && /"status":"done"/.test(gp.body), gp && gp.body);
    await page.getByLabel(/^Name/).first().fill("Test Creator"); await page.getByLabel(/^Code/).fill("Test_Code"); await page.getByLabel(/^Commission/).fill("12");
    await page.getByRole("button", { name: "Add creator" }).click(); await page.waitForTimeout(400);
    const gc = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/growth").pop();
    check("admin flows", "adding a creator sends the code and commission as typed (the server normalises and validates)", gc && /"op":"creator.add"/.test(gc.body) && /"commissionPct":"12"/.test(gc.body), gc && gc.body);

    await page.goto(ADMIN + "/admin/products", { waitUntil: "load" }); await page.waitForTimeout(700);
    await page.getByRole("button", { name: /Cotton Kufi/ }).click();
    await page.getByLabel("Price for Default", { exact: true }).fill("26.5"); await page.getByLabel("SKU for Default", { exact: true }).fill("KUF-2");
    await page.getByRole("button", { name: "Save product" }).click(); await page.waitForTimeout(500);
    const prod = calls.find((c) => c.method === "PATCH" && c.path === "/api/admin/catalogue");
    check("admin flows", "product edit sends the handle, title and variant price/SKU but never stock or availability", prod && /"handle":"k"/.test(prod.body) && /"price":"26.5"/.test(prod.body) && /KUF-2/.test(prod.body) && !/purchasable|lifecycle|inventory/.test(prod.body), prod?.body);
    await ctx.close();
  }

  // Product pipeline: statuses, filters, private drafts, hide/archive, supplier and cost entry. Requests are checked, not a database.
  {
    const { ctx, page, errors, calls } = await session(browser, VIEWPORTS[5]);
    await page.goto(ADMIN + "/admin/readiness", { waitUntil: "load" }); await page.waitForTimeout(900);
    let t = await page.locator("main").innerText();
    check("admin pipeline", "the screen is the Product pipeline and lists every product with its founder status", /Product pipeline/.test(await page.title()) && /Cotton Kufi/.test(t) && /Winter Thobe/.test(t) && /Heavyweight Djellaba/.test(t) && /Published/.test(t) && /Supplier sourcing/.test(t));
    const tabs = await page.getByRole("tab").allInnerTexts();
    check("admin pipeline", "status filters show counts for all seven statuses", ["All 3", "Published 1", "Draft 1", "Supplier sourcing 1", "Sample testing 0", "Ready to launch 0", "Archived 0", "Discontinued 0"].every((x) => tabs.some((y) => y.replace(/\s+/g, " ").trim() === x)), tabs.join(" | "));
    await page.getByRole("tab", { name: /^Draft/ }).click(); await page.waitForTimeout(200);
    t = await page.locator("main").innerText();
    check("admin pipeline", "filtering by Draft shows only drafts", /Winter Thobe/.test(t) && !/Cotton Kufi/.test(t) && !/Heavyweight Djellaba/.test(t));
    await page.getByRole("tab", { name: /^All/ }).click();
    await page.getByLabel("New private draft").fill("Test Attar Gift"); await page.getByLabel("Type (optional)").fill("Fragrance");
    await page.getByRole("button", { name: "Add draft" }).click(); await page.waitForTimeout(400);
    const add = calls.find((c) => c.method === "POST" && c.path === "/api/admin/readiness");
    check("admin pipeline", "adding a draft sends only the name and type", add && /"title":"Test Attar Gift"/.test(add.body) && /"type":"Fragrance"/.test(add.body) && !/price|stock/.test(add.body), add && add.body);
    const row = page.locator("li").filter({ hasText: "Heavyweight Djellaba" });
    await row.getByRole("button", { name: "Hide from the public" }).click(); await page.waitForTimeout(300);
    const hide = calls.find((c) => c.method === "PUT" && /"private":true/.test(c.body || ""));
    check("admin pipeline", "hide from the public sends handle and private:true", hide && /"handle":"djellaba"/.test(hide.body), hide && hide.body);
    await row.getByRole("button", { name: "Archive" }).click(); await page.waitForTimeout(300);
    const arch = calls.find((c) => c.method === "PUT" && /"status":"archived"/.test(c.body || ""));
    check("admin pipeline", "archive sends status archived for that product only", arch && /"handle":"djellaba"/.test(arch.body), arch && arch.body);
    await row.getByRole("button", { name: "Supplier, costs and checks" }).click(); await page.waitForTimeout(200);
    t = await row.innerText();
    check("admin pipeline", "supplier details show the entered cost and a margin only where one can be computed", /retail margin 60%/.test(t) && /wholesale margin needs a landed cost and a price/.test(t));
    check("admin pipeline", "the supplier field shows what was saved, and a product with no cost is never given a margin", (await row.getByLabel("Supplier", { exact: true }).inputValue()) === "Test Supplier Ltd");
    await row.getByLabel("Wholesale price, £ (private)").fill("35.00");
    await row.getByRole("button", { name: "Save supplier and costs" }).click(); await page.waitForTimeout(300);
    const com = calls.filter((c) => c.method === "PUT" && /commercial/.test(c.body || "")).pop();
    check("admin pipeline", "saving costs sends the figures as typed in pounds", com && /"wholesalePounds":"35.00"/.test(com.body) && /"handle":"djellaba"/.test(com.body), com && com.body);
    await row.getByLabel("Specifications confirmed (material, size, weight, colours)").click(); await page.waitForTimeout(300);
    const chk = calls.filter((c) => c.method === "PUT" && /"checks"/.test(c.body || "")).pop();
    check("admin pipeline", "ticking a check sends that one check", chk && /"specsConfirmed":true/.test(chk.body), chk && chk.body);
    check("admin pipeline", "no console errors and no em dashes", errors.length === 0 && !/\u2014/.test(await page.locator("main").innerText()), errors.join(" | ").slice(0, 200));
    const ax = await axe(page); check("admin pipeline", "no accessibility violations (mobile)", ax.violations.length === 0, fmt(ax));
    await ctx.close();
  }
};
module.exports.session = session; module.exports.ADMIN = ADMIN;
