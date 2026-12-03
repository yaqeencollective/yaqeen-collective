#!/usr/bin/env node
/**
 * Create a private creator-gift invitation (owner-run; the link is shown ONCE, only its hash is stored).
 *   node scripts/create-gift-invite.mjs --label "Creator name" --handles white-saudi-thobe-ad-daffa,masri-banded-kufi \
 *        --cap 60 --days 30 [--campaign eid-2027] [--email a@b.com] [--dry]
 * Needs NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (and NEXT_PUBLIC_SITE_URL for the printed link).
 */
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const dry = process.argv.includes("--dry");
const label = arg("label"); const handles = (arg("handles", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
if (!label || !handles.length) { console.error("Usage: --label <name> --handles a,b [--cap 60] [--days 30] [--campaign x] [--email e] [--dry]"); process.exit(1); }
const cap = Math.round(parseFloat(arg("cap", "60")) * 100); const days = parseInt(arg("days", "30"), 10);
const token = randomBytes(24).toString("base64url");
const token_hash = createHash("sha256").update(token).digest("hex");
const row = { token_hash, recipient_label: label, recipient_email: arg("email") ?? null, campaign: arg("campaign") ?? null, allowed_handles: handles, value_cap_pence: cap, expires_at: new Date(Date.now() + days * 86400000).toISOString() };
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";
if (dry) { console.log("DRY RUN — nothing stored.", { ...row, token_hash: "…" }); console.log(`${site}/gift/${token}`); process.exit(0); }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { error } = await db.from("gift_invites").insert(row);
if (error) { console.error(error.message); process.exit(1); }
await db.from("customer_events").insert({ type: "creator_invited", payload: { label } });
console.log(`Invitation created for ${label} (expires in ${days} days). Send this private link ONCE:\n\n  ${site}/gift/${token}\n`);
