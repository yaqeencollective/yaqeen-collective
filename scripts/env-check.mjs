#!/usr/bin/env node
/**
 * Audits which environment variables are configured, without ever printing a value.
 *   node scripts/env-check.mjs --target preview            checks the variables in THIS shell
 *   vercel env pull .env.check --environment=preview && set -a && . ./.env.check && set +a && node scripts/env-check.mjs --target preview; rm .env.check
 * (the file is git-ignored by .env* and is deleted straight after). Exit code 1 if any error.
 */
import { auditEnv } from "./lib/env-check.mjs";
const i = process.argv.indexOf("--target");
const target = i >= 0 ? process.argv[i + 1] : "development";
if (!["development", "preview", "production"].includes(target)) { console.error("--target must be development, preview or production"); process.exit(2); }
const { rows, problems } = auditEnv(process.env, target);
for (const r of rows) console.log(`${r.configured ? " set     " : r.required ? " MISSING " : " unset   "} ${r.name}${r.mode ? `  [${r.mode} mode]` : ""}${r.host ? `  [${r.host}]` : ""}  (${r.kind}${r.required ? ", required" : ""})`);
for (const p of problems) console.log(`${p.level === "error" ? " ERROR" : " WARN "} ${p.message}`);
console.log(`\n${problems.filter((p) => p.level === "error").length} error(s), ${problems.filter((p) => p.level === "warn").length} warning(s) for target '${target}'. No values were printed.`);
process.exit(problems.some((p) => p.level === "error") ? 1 : 0);
