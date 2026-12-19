/* A tiny PostgREST stand-in (127.0.0.1:54399) so the REAL Next.js server code for the personalised link page and its APIs runs end to end in a browser test.
 * Level: LOCAL BROWSER + REAL SERVER CODE + FAKE DATABASE. It proves page and route behaviour (nothing consumed by a scan, duplicate claims refused, expiry,
 * revocation), not PostgreSQL rules (those are proved in tests/pg) and not the live project. Usage: node tests/e2e/mock-supabase.cjs */
const http = require("http");
const crypto = require("crypto");
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
const T = { ok: "A".repeat(32), expired: "B".repeat(32), revoked: "C".repeat(32), gift: "D".repeat(32) };
const org = "123e4567-e89b-42d3-a456-426614174001";
const mk = (id, token, o = {}) => ({ id, token_hash: sha(token), organisation_id: org, kind: "wholesale", headline: "SYNTHETIC private quote for Acme", intro: null, featured_handles: [], gift_handle: null, gift_max_qty: 0, qty_options: [50, 100, 250], status: "active", expires_at: "2099-01-01T00:00:00Z", ...o });
const db = {
  crm_landing_links: [mk("l1", T.ok), mk("l2", T.expired, { expires_at: "2020-01-01T00:00:00Z" }), mk("l3", T.revoked, { status: "revoked" }), mk("l4", T.gift, { kind: "creator_gift", gift_handle: "al-sitr", gift_max_qty: 1 })],
  crm_leads: [], crm_link_events: [], crm_organisations: [{ id: org, status: "identified" }], customer_events: [],
};
const log = [];
const eq = (rows, q) => rows.filter((r) => [...new URLSearchParams(q).entries()].every(([k, v]) => !v.startsWith("eq.") || String(r[k]) === v.slice(3)));
http.createServer((req, res) => {
  let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
    const u = new URL(req.url, "http://x"); const t = u.pathname.replace("/rest/v1/", "");
    if (u.pathname === "/__log") { res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ log, leads: db.crm_leads, events: db.crm_link_events, links: db.crm_landing_links })); }
    if (u.pathname === "/__reset") { db.crm_leads.length = 0; db.crm_link_events.length = 0; log.length = 0; return res.end("ok"); }
    if (u.pathname.startsWith("/rest/v1/rpc/")) { res.setHeader("content-type", "application/json"); return res.end("true"); }
    const rows = db[t]; res.setHeader("content-type", "application/json");
    log.push(`${req.method} ${t}`);
    if (!rows) { return res.end(req.method === "GET" ? "[]" : "null"); }
    if (req.method === "GET") {
      const found = eq(rows, u.search.slice(1));
      if ((req.headers.prefer || "").includes("count=exact")) { res.setHeader("content-range", `0-${Math.max(found.length - 1, 0)}/${found.length}`); return res.end(req.method === "HEAD" ? "" : "[]"); }
      if ((req.headers.accept || "").includes("pgrst.object")) { if (!found.length) { res.statusCode = 406; return res.end(JSON.stringify({ code: "PGRST116", message: "no rows" })); } return res.end(JSON.stringify(found[0])); }
      return res.end(JSON.stringify(found));
    }
    if (req.method === "HEAD") { const found = eq(rows, u.search.slice(1)); res.setHeader("content-range", `0-${Math.max(found.length - 1, 0)}/${found.length}`); return res.end(); }
    if (req.method === "POST") {
      const rec = JSON.parse(body || "{}");
      if (t === "crm_leads" && rec.kind === "gift_claim" && rows.some((r) => r.link_id === rec.link_id && r.kind === "gift_claim")) { res.statusCode = 409; return res.end(JSON.stringify({ code: "23505", message: "duplicate key" })); }
      rows.push({ id: `r${rows.length + 1}`, ...rec }); res.statusCode = 201; return res.end("[]");
    }
    if (req.method === "PATCH") { res.statusCode = 204; return res.end(); }
    res.end("[]");
  });
}).listen(54399, "127.0.0.1", () => console.log("mock supabase on 54399"));
