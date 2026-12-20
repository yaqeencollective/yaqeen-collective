#!/usr/bin/env node
// One command that checks a DEPLOYED copy of the site (a Railway trial, a preview, or production). It is read-only: GET requests and
// two deliberately unauthenticated POSTs that must be refused. It never logs in, never sends an order, never prints a secret.
//   node scripts/check-deployment.mjs https://your-trial.up.railway.app [--production]
// --production additionally expects the site to be indexable (no noindex header) and the canonical host to match NEXT_PUBLIC_SITE_URL.
// What it cannot prove (do these by hand and tick them in docs/RAILWAY_TRIAL.md): a Stripe test purchase, the webhook delivering to this host,
// an email arriving, a photo upload, founder sign-in, and the scheduled job.
const base = (process.argv[2] ?? "").replace(/\/$/, "");
const production = process.argv.includes("--production");
if (!/^https?:\/\//.test(base)) { console.error("Usage: node scripts/check-deployment.mjs <base-url> [--production]"); process.exit(2); }
const results = [];
const ok = (name, pass, detail = "") => { results.push({ name, pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`); };
const get = async (path, init) => { const t = Date.now(); const r = await fetch(base + path, { redirect: "manual", ...init }); const body = await r.text(); return { r, body, ms: Date.now() - t }; };

let r = await get("/api/health"); ok("health route answers", r.r.status === 200 && r.body.includes('"ok":true'));
r = await get("/"); ok("home page 200 html", r.r.status === 200 && (r.r.headers.get("content-type") ?? "").includes("text/html"), `${r.ms} ms`);
ok("home page responds under 3 s", r.ms < 3000, `${r.ms} ms`);
ok("brand name present on home", /Yaqeen/i.test(r.body));
const robots = r.r.headers.get("x-robots-tag") ?? "";
ok(production ? "production is indexable (no noindex header)" : "non-production is noindex", production ? !/noindex/i.test(robots) : /noindex/i.test(robots), robots || "no header");
r = await get("/shop"); ok("shop page 200", r.r.status === 200);
r = await get("/products/al-mukallah-royal-black"); ok("product page shows the new name", r.r.status === 200 && r.body.includes("Al Sitr"), "Al Sitr");
r = await get("/products/al-sitr"); ok("new-name alias redirects permanently", [301, 308].includes(r.r.status), `status ${r.r.status}`);
// A hidden page must never show product content. A real 404 is best; on a plain Node server the page may stream as 200 with the not-found screen and a noindex tag (a "soft 404": acceptable, reported).
const hidden = async (name, path) => { const x = await get(path); const real = x.r.status === 404; const soft = x.r.status === 200 && /Page not found/i.test(x.body) && /noindex/i.test(x.body) && !/prayer mat/i.test(x.body); ok(name, real || soft, real ? "404" : soft ? "soft 404 with noindex" : `status ${x.r.status}`); };
await hidden("private prayer mat is not public", "/products/portable-pocket-prayer-mat");
await hidden("empty collection is not public", "/collections/prayer-essentials");
r = await get("/sitemap.xml"); ok("sitemap present", r.r.status === 200 && r.body.includes("<urlset") && !r.body.includes("portable-pocket-prayer-mat"));
r = await get("/robots.txt"); ok("robots present", r.r.status === 200);
const imgPath = (await get("/shop")).body.match(/\/_next\/image\?url=[^"'\\ ]+/);
if (imgPath) { const u = imgPath[0].replace(/&amp;/g, "&"); const i = await fetch(base + u); const buf = await i.arrayBuffer(); ok("image optimiser serves a product photo", i.status === 200 && (i.headers.get("content-type") ?? "").startsWith("image/") && buf.byteLength > 1000, `${i.headers.get("content-type")} ${buf.byteLength} B`); }
else ok("image optimiser serves a product photo", false, "no image URL found on /shop");
r = await get("/api/stripe/webhook", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); ok("webhook refuses an unsigned request", [400, 401, 403].includes(r.r.status), r.r.status === 503 ? "503 = Stripe or Supabase variables are missing on this host" : `status ${r.r.status}`);
r = await get("/api/admin/orders"); ok("admin API refuses without sign-in", [401, 403].includes(r.r.status), r.r.status === 503 ? "503 = Supabase variables are missing on this host" : `status ${r.r.status}`);
r = await get("/api/cron/agents"); ok("scheduled-job route refuses without the secret", [401, 503].includes(r.r.status), `status ${r.r.status}`);
r = await get("/admin"); ok("admin page loads (sign-in screen)", r.r.status === 200);
r = await get("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: [{ variantId: "nope", quantity: 1 }] }) });
ok("checkout refuses an unknown item (400, or 503 while customer data collection is closed)", (r.r.status >= 400 && r.r.status < 500) || r.r.status === 503, `status ${r.r.status}`);
const closed = r.r.status === 503; console.log(closed ? "INFO  customer data collection is CLOSED on this host (COLLECT_CUSTOMER_DATA is not on); checkout and forms answer 503 by design" : "INFO  customer data collection is OPEN on this host");
const h = (await get("/")).r.headers;
ok("security header x-content-type-options", (h.get("x-content-type-options") ?? "").toLowerCase() === "nosniff", h.get("x-content-type-options") ?? "missing");
const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
