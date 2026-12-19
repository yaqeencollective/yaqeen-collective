/**
 * Environment-variable audit. Pure: takes an env object and a target, returns findings. It NEVER returns a value: only whether a
 * variable is configured, and for payment keys whether the mode is test or live. (The Supabase host is returned so you can confirm the
 * project reference; it is not a secret.)
 */
export const VARS = [
  // [name, kind, required for, note]
  ["NEXT_PUBLIC_SITE_URL", "public", ["preview", "production"], "canonical URLs, sitemap, emails"],
  ["NEXT_PUBLIC_SUPABASE_URL", "public", ["preview", "production"], "Supabase project URL"],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "public", ["preview", "production"], "browser key, protected by row-level security"],
  ["SUPABASE_SERVICE_ROLE_KEY", "secret", ["preview", "production"], "server only, bypasses row-level security"],
  ["COMMERCE_PROVIDER", "config", ["preview", "production"], "must be supabase once the catalogue is loaded"],
  ["STRIPE_SECRET_KEY", "secret", ["production"], "checkout; sk_test_ in preview, sk_live_ only in production"],
  ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "public", ["production"], "pk_test_ / pk_live_"],
  ["STRIPE_WEBHOOK_SECRET", "secret", ["production"], "one per endpoint; test and live differ"],
  ["RESEND_API_KEY", "secret", ["production"], "email sending (with EMAIL_FROM)"],
  ["EMAIL_FROM", "config", ["production"], "e.g. Yaqeen Collective <support@yaqeencollective.com>"],
  ["STRIPE_AUTOMATIC_TAX", "config", [], "leave UNSET: Yaqeen is not VAT-registered (docs/VAT.md)"],
  ["STRIPE_CHECKOUT_LOGO_URL", "config", [], "public https URL of the Checkout logo (docs/STRIPE.md); unset = no logo sent"],
  ["ADMIN_ALERT_EMAIL", "config", [], "defaults to the support address"],
  ["RATE_LIMIT_SALT", "secret", ["production"], "salts hashed IPs in the rate limiter"],
  ["NEXT_PUBLIC_ANALYTICS", "public", [], "off unless 'on' and visitor consents"],
];
const TEST_ONLY = ["COMMERCE_FIXTURE", "E2E_BYPASS_TOKEN", "E2E_BASE", "PG_TEST_URL"];

const has = (env, k) => typeof env[k] === "string" && env[k].trim() !== "";
export const stripeMode = (v) => (/^(sk|pk|rk)_test_/.test(v ?? "") ? "test" : /^(sk|pk|rk)_live_/.test(v ?? "") ? "live" : v ? "unrecognised" : "none");

/** target: development | preview | production */
export function auditEnv(env, target) {
  const rows = [], problems = [];
  const bad = (m) => problems.push({ level: "error", message: m });
  const warn = (m) => problems.push({ level: "warn", message: m });
  for (const [name, kind, req] of VARS) {
    const set = has(env, name);
    const row = { name, kind, configured: set, required: req.includes(target) };
    if (/STRIPE_(SECRET|PUBLISHABLE)/.test(name) && set) row.mode = stripeMode(env[name]);
    if (name === "NEXT_PUBLIC_SUPABASE_URL" && set) { try { row.host = new URL(env[name]).host; } catch { bad("NEXT_PUBLIC_SUPABASE_URL is not a valid URL"); } }
    rows.push(row);
    if (row.required && !set) bad(`${name} is required for ${target} and is not configured`);
  }
  // Names that must never be exposed to the browser.
  for (const k of Object.keys(env)) if (/^NEXT_PUBLIC_.*(SECRET|SERVICE_ROLE|WEBHOOK|PRIVATE|PASSWORD)/i.test(k)) bad(`${k} is exposed to the browser by its NEXT_PUBLIC_ prefix`);
  // Live money must never be reachable from a non-production environment.
  const modes = ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"].map((k) => stripeMode(env[k])).filter((m) => m !== "none");
  if (target !== "production" && modes.includes("live")) bad(`a LIVE Stripe key is configured for ${target}; use test keys outside production`);
  if (target === "production" && modes.includes("test")) warn("a TEST Stripe key is configured for production: fine before launch, but no real payment can be taken");
  if (new Set(modes).size > 1) bad("Stripe secret and publishable keys are in different modes (test vs live)");
  if (has(env, "STRIPE_SECRET_KEY") && !has(env, "STRIPE_WEBHOOK_SECRET")) warn("STRIPE_SECRET_KEY is set without STRIPE_WEBHOOK_SECRET: customers could pay and no order would be recorded");
  if (has(env, "RESEND_API_KEY") !== has(env, "EMAIL_FROM")) warn("RESEND_API_KEY and EMAIL_FROM must both be set, or nothing is sent");
  if (has(env, "SUPABASE_SERVICE_ROLE_KEY") && env.SUPABASE_SERVICE_ROLE_KEY === env.NEXT_PUBLIC_SUPABASE_ANON_KEY) bad("the service-role key equals the anon key");
  // Supabase issues two server-key formats: the new "sb_secret_..." key and the legacy service_role JWT. Both work with supabase-js. A publishable key in the server slot is a mistake.
  if (has(env, "SUPABASE_SERVICE_ROLE_KEY") && /^sb_publishable_/.test(env.SUPABASE_SERVICE_ROLE_KEY)) bad("SUPABASE_SERVICE_ROLE_KEY holds a publishable key, not a secret key");
  if (target === "production") {
    if (["local", "fixture"].includes(env.COMMERCE_PROVIDER ?? "local")) warn(`COMMERCE_PROVIDER is '${env.COMMERCE_PROVIDER ?? "local"}': the site serves the repository snapshot, not the database`);
    for (const k of TEST_ONLY) if (has(env, k)) bad(`${k} is a test-only variable and must not be set in production`);
  }
  if (has(env, "NEXT_PUBLIC_SITE_URL") && target === "production" && !/^https:\/\/(www\.)?yaqeencollective\.com\/?$/.test(env.NEXT_PUBLIC_SITE_URL)) warn("NEXT_PUBLIC_SITE_URL is not the production domain");
  return { target, rows, problems };
}
