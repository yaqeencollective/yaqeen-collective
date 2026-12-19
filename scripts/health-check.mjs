#!/usr/bin/env node
/**
 * Business health check. One command, three layers, no paid services, no writes.
 *
 *   npm run health                         repo + data checks (always), database checks when credentials are in the shell
 *   npm run health -- --url https://yaqeencollective.com     also probe the deployed site (status, noindex, key routes)
 *   npm run health -- --json               machine-readable output (for a scheduled job)
 *
 * Exit code: 0 all clear (warnings allowed), 1 at least one ERROR. Warnings are things to look at, errors are things that would
 * lose money, stock or trust. Nothing here changes data: the database layer only calls read-only functions and selects.
 * Credentials are read from the environment only (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY), never from a file in git.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const JSON_OUT = args.includes("--json");
const urlIdx = args.indexOf("--url");
const SITE = urlIdx >= 0 ? args[urlIdx + 1]?.replace(/\/$/, "") : null;
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

const results = [];
const add = (level, area, name, detail = "") => results.push({ level, area, name, detail });
const ok = (area, name, d) => add("ok", area, name, d);
const warn = (area, name, d) => add("warn", area, name, d);
const err = (area, name, d) => add("error", area, name, d);

// ── 0. Codebase index (docs/INDEX.md, generated for agents; a stale index is a warning, never an error) ──────────────────
try {
  const { execFileSync } = await import("node:child_process");
  execFileSync("node", [join(root, "scripts/gen-index.mjs"), "--check"], { cwd: root, stdio: "pipe", timeout: 10000 });
  ok("index", "docs/INDEX.md is current");
} catch (e) {
  warn("index", "docs/INDEX.md is stale or missing", "run: npm run index");
}

// ── 1. Media independence: every catalogue image is a local file whose bytes match the recorded hash ─────────────────────
try {
  const man = read("data/media-manifest.json").files;
  const cat = read("data/catalogue.json");
  const { _meta, ...served } = cat;   // _meta.originalImageBase records where the files came from; it is never served
  const shopify = JSON.stringify(served).match(/cdn\.shopify\.com/g)?.length ?? 0;
  shopify ? err("media", "catalogue still references the Shopify CDN", `${shopify} reference(s)`) : ok("media", "catalogue has no Shopify CDN reference");
  let bad = [], missing = [];
  for (const [file, m] of Object.entries(man)) {
    const p = join(root, "public/media/products", file);
    if (!existsSync(p)) { missing.push(file); continue; }
    if (createHash("sha256").update(readFileSync(p)).digest("hex") !== m.sha256) bad.push(file);
  }
  missing.length ? err("media", "product images missing", missing.join(", ")) : ok("media", `${Object.keys(man).length} product images present`);
  bad.length ? err("media", "product image bytes differ from the recorded hash", bad.join(", ")) : ok("media", "every product image matches its sha256");
  const hero = ["hero-poster.jpg"].filter((f) => !existsSync(join(root, "public/media/hero", f)));
  hero.length ? warn("media", "hero files missing", hero.join(", ")) : ok("media", "hero poster present");
} catch (e) { err("media", "could not read the media manifest", String(e.message ?? e)); }

// ── 2. Content honesty: nothing that promises what is not live ────────────────────────────────────────────────────────────
try {
  const site = read("data/site.json");
  const { shipping: { processing, ...shipRest }, ...siteRest } = site;   // "processing" is the owner's dispatch claim, flagged separately in docs/POLICY_AUDIT.md
  const text = JSON.stringify({ ...siteRest, shipping: shipRest });
  /(standard|delivery takes)[^.]{0,40}\d\s?[–-]\s?\d\s*business days/i.test(text) ? warn("copy", "a fixed delivery estimate is hard-coded in site.json", "delivery times must come from /admin/settings") : ok("copy", "no hard-coded delivery estimate");
  /EU, the US|Australia/i.test(text) ? warn("copy", "an international delivery claim is hard-coded", "use {{internationalAnswer}}") : ok("copy", "no hard-coded international claim");
  const inc = read("data/content.json").config?.newsletter?.incentive ?? {};
  inc.enabled && inc.approved ? warn("copy", "the 10% welcome incentive is switched ON", "confirm the owner approved it and Stripe + Supabase are live") : ok("copy", "10% welcome incentive is off (gated by enabled + approved)");
  const reviews = existsSync(join(root, "data/reviews.json")) ? read("data/reviews.json") : [];
  ok("copy", `${Array.isArray(reviews) ? reviews.length : 0} genuine reviews in the repository`, "ratings appear only when genuine reviews exist");
} catch (e) { err("copy", "could not read site content", String(e.message ?? e)); }

// ── 3. Repository hygiene: no secret-shaped values, no customer exports tracked ──────────────────────────────────────────
try {
  const { execFileSync } = await import("node:child_process");
  const files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  const risky = files.filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !f.endsWith(".example") || /private-exports\/|\.(customers|orders)\.csv$/.test(f));
  risky.length ? err("repo", "private files are tracked by git", risky.join(", ")) : ok("repo", "no env files or customer exports tracked");
  const re = /(sk_live_[A-Za-z0-9]{10,}|sk_test_[A-Za-z0-9]{10,}|whsec_[A-Za-z0-9]{10,}|eyJhbGciOi[A-Za-z0-9_-]{30,}|re_[A-Za-z0-9]{20,})/;
  const hits = [];
  for (const f of files) {
    if (/\.(png|jpe?g|webp|avif|mp4|webm|ico|woff2?|svg|lock)$/i.test(f) || f.startsWith("package-lock") || f.startsWith("tests/")) continue;
    const p = join(root, f);
    if (!existsSync(p) || statSync(p).size > 600_000) continue;
    if (re.test(readFileSync(p, "utf8"))) hits.push(f);
  }
  hits.length ? err("repo", "secret-shaped value in tracked file", hits.join(", ")) : ok("repo", "no secret-shaped values in tracked files");
} catch (e) { warn("repo", "git checks skipped", String(e.message ?? e)); }

// ── 4. Migrations are contiguous ────────────────────────────────────────────────────────────────────────────────────────
try {
  const names = readdirSync(join(root, "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
  const nums = names.map((n) => Number(n.slice(0, 3)));
  nums.every((n, i) => n === i + 1) ? ok("db", `migrations 001-${String(nums.length).padStart(3, "0")} contiguous`) : err("db", "migration numbering has a gap", names.join(", "));
} catch (e) { err("db", "cannot list migrations", String(e.message ?? e)); }

// ── 5. Live database (only when credentials are present in the shell) ───────────────────────────────────────────────────
const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL, sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!sbUrl || !sbKey) {
  warn("db", "live database checks skipped", "set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the shell to include them");
} else {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(sbUrl, sbKey, { auth: { persistSession: false, autoRefreshToken: false } });
    ok("db", `connected to ${new URL(sbUrl).host}`);
    const integ = await db.rpc("inventory_integrity");
    if (integ.error) err("db", "inventory_integrity() failed (is migration 008 applied?)", integ.error.message);
    else for (const r of integ.data ?? []) {
      if (r.n > 0) add(r.severity === "error" ? "error" : "warn", "inventory", r.check_name, `${r.n} affected`);
    }
    if (!integ.error && !(integ.data ?? []).some((r) => r.n > 0)) ok("inventory", "inventory integrity: no problems");
    const q = async (label, build, level, test) => {
      const { count, error } = await build(db);
      if (error) return warn("db", `${label}: query failed`, error.message);
      count > 0 ? add(level, "ops", label, `${count}`) : ok("ops", `${label}: none`);
    };
    const since = (h) => new Date(Date.now() - h * 3600e3).toISOString();
    await q("webhook events failed or dead", (d) => d.from("webhook_events").select("id", { count: "exact", head: true }).in("status", ["failed", "dead"]), "error");
    await q("webhook events received but not processed for over 15 min", (d) => d.from("webhook_events").select("id", { count: "exact", head: true }).eq("status", "received").lt("created_at", since(0.25)), "warn");
    await q("orders flagged needs_review", (d) => d.from("orders").select("id", { count: "exact", head: true }).eq("needs_review", true), "warn");
    await q("paid orders not yet dispatched for over 72 hours", (d) => d.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "paid").in("fulfilment_status", ["unfulfilled", "packed"]).lt("created_at", since(72)), "warn");
    await q("emails failed to send", (d) => d.from("email_outbox").select("id", { count: "exact", head: true }).eq("status", "failed"), "warn");
    await q("emails queued for over 1 hour", (d) => d.from("email_outbox").select("id", { count: "exact", head: true }).eq("status", "queued").lt("created_at", since(1)), "warn");
    await q("contact messages unread for over 48 hours", (d) => d.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new").lt("created_at", since(48)), "warn");
    const admins = await db.from("admins").select("user_id", { count: "exact", head: true });
    !admins.error && admins.count === 0 ? err("db", "no administrator exists", "add one (docs/FOUNDER_SETUP.md)") : ok("db", "at least one administrator exists");
  } catch (e) { err("db", "database check crashed", String(e.message ?? e)); }
}

// ── 6. Deployed site probe (only with --url) ────────────────────────────────────────────────────────────────────────────
if (SITE) {
  // A scoped Vercel "Protection Bypass for Automation" secret, from the environment only, goes to this one origin and nowhere else.
  const bypass = process.env.E2E_BYPASS_TOKEN ? { "x-vercel-protection-bypass": process.env.E2E_BYPASS_TOKEN } : {};
  const get = async (path, init = {}) => { try { return await fetch(SITE + path, { redirect: "manual", signal: AbortSignal.timeout(15000), ...init, headers: { ...bypass, ...(init.headers ?? {}) } }); } catch (e) { return { status: 0, headers: new Headers(), text: async () => "", err: e }; } };
  for (const [path, want] of [["/", 200], ["/shop", 200], ["/pages/shipping", 200], ["/pages/returns", 200], ["/pages/contact", 200], ["/sitemap.xml", 200], ["/robots.txt", 200], ["/cart", 200]]) {
    const r = await get(path);
    r.status === want ? ok("site", `GET ${path} ${r.status}`) : err("site", `GET ${path}`, `expected ${want}, got ${r.status}`);
  }
  const home = await get("/");
  if (home.status === 302 && /vercel\.com\/sso-api/.test(home.headers.get("location") ?? "")) err("site", "deployment is behind Vercel login", "set E2E_BYPASS_TOKEN (Protection Bypass for Automation) to test it");
  const preview = /vercel\.app$/.test(new URL(SITE).host);
  const robotsMeta = (await home.text?.()) ?? "";
  const noindex = /noindex/i.test(robotsMeta) || /noindex/i.test(home.headers.get("x-robots-tag") ?? "");
  preview ? (noindex ? ok("site", "preview host is noindex") : err("site", "preview host is indexable")) : (noindex ? err("site", "production host is noindex") : ok("site", "production host is indexable"));
  const adm = await get("/api/admin/overview");
  [401, 403].includes(adm.status) ? ok("security", "admin API rejects anonymous requests") : err("security", "admin API answered an anonymous request", `status ${adm.status}`);
  const wh = await get("/api/stripe/webhook", { method: "POST", body: "{}", headers: { "content-type": "application/json", "stripe-signature": "t=1,v1=bad" } });
  [400, 401, 503].includes(wh.status) ? ok("security", `webhook rejects a bad signature (${wh.status})`) : err("security", "webhook did not reject an unsigned request", `status ${wh.status}`);
  const co = await get("/api/checkout", { method: "POST", body: JSON.stringify({ items: [{ variantId: "nope", quantity: 1 }] }), headers: { "content-type": "application/json" } });
  [400, 404, 409, 422, 503].includes(co.status) ? ok("security", `checkout refuses an unknown variant (${co.status})`) : err("security", "checkout accepted an unknown variant", `status ${co.status}`);
}

// ── Output ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const errors = results.filter((r) => r.level === "error"), warns = results.filter((r) => r.level === "warn");
if (JSON_OUT) {
  console.log(JSON.stringify({ at: new Date().toISOString(), errors: errors.length, warnings: warns.length, results }, null, 2));
} else {
  const mark = { ok: "  ok   ", warn: " WARN  ", error: " ERROR " };
  for (const r of results) console.log(`${mark[r.level]} [${r.area}] ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
  console.log(`\n${errors.length} error(s), ${warns.length} warning(s), ${results.length - errors.length - warns.length} passed.`);
  if (!sbUrl) console.log("Database and order checks did not run (no credentials in this shell). That is not the same as passing.");
}
process.exit(errors.length ? 1 : 0);
