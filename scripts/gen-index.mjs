#!/usr/bin/env node
/**
 * Generates docs/INDEX.md, a lookup table of routes, exports, data keys, migrations, tests, scripts and docs.
 * Purpose: answer "where does X live" with one grep instead of several searches (skill: codebase-map).
 *
 *   node scripts/gen-index.mjs           write docs/INDEX.md
 *   node scripts/gen-index.mjs --check   exit 1 if the committed index is stale (one-line reason)
 *
 * Rules: Node built-ins only, no network, runs none of the project's code, reads only tracked files (git ls-files),
 * prints data-file KEY NAMES only (never values), skips .env*, private exports, media masters, backups. Output is
 * deterministic (sorted, no timestamps). Extraction is by regex, not a parser. Fails open: on error generation prints
 * one line and exits 0; --check exits 1 only when the index differs.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "docs/INDEX.md");
const DIR_BUDGET = 4000; // characters per directory in the Exports section (a choice, recorded here)
const SKIP = /(^|\/)(\.env|private-exports|media-masters|backups?)(\/|\.|$)|\.(sql\.gz\.enc|customers\.csv|orders\.csv|mp4|webm|png|jpe?g|webp|ico|woff2?)$/i;

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", timeout: 3000, maxBuffer: 64 * 1024 * 1024 });
}
const files = git(["ls-files"]).split("\n").filter((f) => f && !SKIP.test(f)).sort();
const read = (f) => { try { return readFileSync(join(root, f), "utf8"); } catch { return ""; } };

function exportsOf(src) {
  const names = new Set();
  for (const m of src.matchAll(/^export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/gm)) names.add(m[1]);
  for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const n of m[1].split(",")) { const nm = n.trim().split(/\s+as\s+/).pop(); if (nm) names.add(nm); }
  if (/^export\s+default\b/m.test(src) && !names.size) names.add("default");
  return [...names];
}

const lines = [];
const out = (...s) => lines.push(...(s.length ? s : [""]));

// Routes
out("## Routes");
const routeFiles = files.filter((f) => /^src\/app\/.*\/?(page|route|layout)\.(tsx|ts)$/.test(f));
const routes = routeFiles.map((f) => {
  const rel = f.replace(/^src\/app/, "").replace(/\/(page|route|layout)\.(tsx|ts)$/, "");
  const url = ("/" + rel.split("/").filter((s) => s && !/^\(.*\)$/.test(s)).join("/")).replace(/\/+$/, "") || "/";
  const kind = f.match(/(page|route|layout)\.(tsx|ts)$/)[1];
  let extra = "";
  if (kind === "route") extra = [...read(f).matchAll(/export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((m) => m[1]).join(" ");
  return `${url.padEnd(44)} ${f.split("/").pop().padEnd(10)} ${extra}  ${f}`.trimEnd();
}).sort();
for (const r of routes) out(r);

// Exports
out("", "## Exports (names only, regex-extracted; shared folders first)");
const exportFiles = files.filter((f) => /^src\/(lib|components|context)\/.*\.(ts|tsx)$/.test(f) && !/\.(test|spec)\./.test(f));
const byDir = new Map();
for (const f of exportFiles) { const d = dirname(f); (byDir.get(d) ?? byDir.set(d, []).get(d)).push(f); }
const dirs = [...byDir.keys()].sort((a, b) => (a.startsWith("src/lib") ? 0 : 1) - (b.startsWith("src/lib") ? 0 : 1) || a.localeCompare(b));
for (const d of dirs) {
  out(`${d}/`);
  let used = 0, more = 0;
  for (const f of byDir.get(d)) {
    const names = exportsOf(read(f));
    if (!names.length) continue;
    const row = `  ${f.split("/").pop().padEnd(34)} ${names.join(", ")}`;
    if (used + row.length > DIR_BUDGET) { more++; continue; }
    out(row); used += row.length;
  }
  if (more) out(`  ... ${more} more file(s) not listed (budget)`);
}

// Data and config: key names only
out("", "## Data and config (key names only)");
for (const f of files.filter((f) => /^data\/[^/]+\.json$/.test(f))) {
  try {
    const j = JSON.parse(read(f));
    const keys = Array.isArray(j) ? `[array of ${j.length}]` : Object.keys(j).join(", ");
    out(`${f.padEnd(34)} ${keys.slice(0, 240)}`);
  } catch { out(`${f.padEnd(34)} (not parsed)`); }
}

// Migrations
out("", "## Migrations");
for (const f of files.filter((f) => /^supabase\/migrations\/.*\.sql$/.test(f))) {
  const first = read(f).split("\n").find((l) => l.trim().startsWith("--")) ?? "";
  out(`${f.split("/").pop().padEnd(48)} ${first.replace(/^--\s*/, "").slice(0, 110)}`);
}

// Tests
out("", "## Tests");
for (const f of files.filter((f) => /^tests\/.*\.(test|spec)\.(ts|tsx|mjs)$|^tests\/e2e\/.*\.cjs$/.test(f))) {
  const m = read(f).match(/describe\(\s*["'`]([^"'`]+)/);
  out(`${f.padEnd(44)} ${m ? m[1].slice(0, 90) : ""}`.trimEnd());
}

// Scripts and docs
out("", "## Scripts");
for (const f of files.filter((f) => /^scripts\/[^/]+\.(mjs|sh|py)$/.test(f))) {
  const first = read(f).split("\n").map((l) => l.replace(/^(#!.*|\/\*\*?|\*\/?|\/\/|#|"""|\s*\*)\s?/, "").trim()).find((l) => l && !l.startsWith("!")) ?? "";
  out(`${f.padEnd(40)} ${first.slice(0, 100)}`);
}
out("", "## Docs");
for (const f of files.filter((f) => /^(docs\/[^/]+|[A-Z]+)\.md$/.test(f))) {
  const h = read(f).split("\n").find((l) => l.startsWith("#")) ?? "";
  out(`${f.padEnd(40)} ${h.replace(/^#+\s*/, "").slice(0, 100)}`);
}

const body = lines.join("\n") + "\n";
let fp;
try {
  const staged = git(["ls-files", "-s"]).split("\n").filter((l) => { const p = l.split("\t")[1]; return p && !SKIP.test(p) && p !== "docs/INDEX.md" && /^(src|data|supabase|tests|scripts|docs)\//.test(p); }).join("\n");
  fp = createHash("sha256").update(staged).update(body).digest("hex").slice(0, 16);
} catch { fp = createHash("sha256").update(body).digest("hex").slice(0, 16); }
const header = `# Codebase index (generated, do not edit)\nfingerprint: ${fp}   files: ${files.length}   extraction: regex, not a parser\nregenerate: npm run index    check: npm run index:check\nUse: grep -n "<name>" docs/INDEX.md, then read only the lines you need. Never load this file whole.\n\n`;
const text = header + body;

if (process.argv.includes("--check")) {
  const have = existsSync(OUT) ? readFileSync(OUT, "utf8").match(/^fingerprint: (\w+)/m)?.[1] : null;
  if (have !== fp) { console.error(`docs/INDEX.md is stale (committed ${have ?? "missing"}, current ${fp}); run: npm run index`); process.exit(1); }
  console.log(`docs/INDEX.md is current (${fp})`);
} else {
  try { writeFileSync(OUT, text); console.log(`wrote docs/INDEX.md: ${text.length} bytes, ${files.length} files, fingerprint ${fp}`); }
  catch (e) { console.log("gen-index: could not write (" + e.message + ")"); }
}
