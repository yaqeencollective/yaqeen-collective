// Gmail integration for the Yaqeen mailbox ONLY (roadmap 1C.2). Stage 1: read-only sync and drafts.
// There is deliberately NO send function in this module: sending needs a later, separately approved scope and a hash-bound approval.
// Tokens are server-side only (never NEXT_PUBLIC_), encrypted at rest with AES-256-GCM, and never logged.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const MAILBOX = "support@yaqeencollective.com";
export const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.compose"] as const; // compose creates drafts; the send call is not implemented
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

/**
 * Draft-only enforcement. The `gmail.compose` scope also allows sending, so the restriction lives HERE: every call to Gmail goes through
 * `gmailFetch`, which refuses anything except reading the profile, listing and reading messages, and creating a draft. Send, drafts.send,
 * delete, trash, modify, import and insert are all unreachable from this code.
 */
export function isAllowedGmailCall(url: string, method: string): boolean {
  const u = new URL(url); if (u.origin + u.pathname.replace(/\/users\/me.*/, "/users/me") !== GMAIL) return false;
  const path = u.pathname.replace(/^\/gmail\/v1\/users\/me/, ""); const m = method.toUpperCase();
  if (m === "GET") return path === "/profile" || path === "/messages" || /^\/messages\/[A-Za-z0-9_-]+$/.test(path);
  if (m === "POST") return path === "/drafts";
  return false;
}
async function gmailFetch(f: typeof fetch, url: string, init: RequestInit = {}): Promise<Response> {
  if (!isAllowedGmailCall(url, init.method ?? "GET")) throw new Error("Blocked: this application is draft-only and cannot make that Gmail call.");
  return f(url, init);
}

export function authUrl(o: { clientId: string; redirectUri: string; state: string }): string {
  const u = new URL(GOOGLE_AUTH);
  u.search = new URLSearchParams({ client_id: o.clientId, redirect_uri: o.redirectUri, response_type: "code", scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", login_hint: MAILBOX, state: o.state }).toString();
  return u.toString();
}
export function seal(plain: string, keyB64: string): string {
  const key = Buffer.from(keyB64, "base64"); if (key.length !== 32) throw new Error("GMAIL_TOKEN_KEY must be 32 bytes, base64");
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", key, iv); const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function unseal(sealed: string, keyB64: string): string {
  const [iv, tag, enc] = sealed.split(".").map((p) => Buffer.from(p, "base64")); const d = createDecipheriv("aes-256-gcm", Buffer.from(keyB64, "base64"), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
export async function refreshAccessToken(o: { clientId: string; clientSecret: string; refreshToken: string }, f: typeof fetch = fetch): Promise<string> {
  const r = await f(GOOGLE_TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, refresh_token: o.refreshToken, grant_type: "refresh_token" }) });
  if (!r.ok) throw new Error(`Google token refresh failed (${r.status})`);
  const j = (await r.json()) as { access_token?: string }; if (!j.access_token) throw new Error("Google returned no access token"); return j.access_token;
}
export type GmailMessage = { id: string; threadId: string; from: string; to: string; subject: string; body: string; date: string; headers: Record<string, string> };
const hdr = (h: { name: string; value: string }[], n: string) => h.find((x) => x.name.toLowerCase() === n)?.value ?? "";
export function parseMessage(m: { id: string; threadId: string; payload?: { headers?: { name: string; value: string }[]; body?: { data?: string }; parts?: unknown[] } }): GmailMessage {
  const h = m.payload?.headers ?? [];
  const findText = (p: { mimeType?: string; body?: { data?: string }; parts?: unknown[] } | undefined): string => {
    if (!p) return ""; if (p.mimeType === "text/plain" && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8");
    for (const c of (p.parts ?? []) as typeof p[]) { const t = findText(c); if (t) return t; } return p.body?.data && !p.mimeType ? Buffer.from(p.body.data, "base64url").toString("utf8") : "";
  };
  return { id: m.id, threadId: m.threadId, from: hdr(h, "from"), to: hdr(h, "to"), subject: hdr(h, "subject"), date: hdr(h, "date"), body: findText(m.payload as never).slice(0, 20_000), headers: Object.fromEntries(h.map((x) => [x.name, x.value])) };
}
/** Google's own reason for a failed call (for example `rateLimitExceeded`, `insufficientPermissions`), with a short message. Never contains a token. */
export async function googleFailure(r: Response, what: string): Promise<Error> {
  let reason = "", message = "";
  try { const j = (await r.clone().json()) as { error?: { message?: string; status?: string; errors?: { reason?: string }[] } }; reason = j.error?.errors?.[0]?.reason ?? j.error?.status ?? ""; message = String(j.error?.message ?? "").replace(/\s+/g, " ").slice(0, 140); } catch { /* not JSON */ }
  return new Error(`${what} failed (${r.status}${reason ? `, ${reason}` : ""})${message ? `: ${message}` : ""}`);
}
const RETRYABLE = /rateLimitExceeded|userRateLimitExceeded|backendError|internalError/i;
const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
/** One Gmail GET with up to two polite retries (1 s, then 2 s) when Google answers 429, 5xx, or 403 for a rate limit. Other 403s (permissions) are never retried. */
async function getWithRetry(f: typeof fetch, url: string, auth: Record<string, string>, sleep: (ms: number) => Promise<void>): Promise<Response> {
  let r = await gmailFetch(f, url, { headers: auth });
  for (let i = 0; i < 2 && !r.ok; i++) {
    const retry = r.status === 429 || r.status >= 500 || (r.status === 403 && RETRYABLE.test(await r.clone().text().catch(() => "")));
    if (!retry) break;
    await sleep(1000 * (i + 1)); r = await gmailFetch(f, url, { headers: auth });
  }
  return r;
}
/**
 * Lists recent messages matching `q` and reads the ones not in `opts.skip` (already recorded). A message that cannot be read is counted in
 * `opts.stats.failed` instead of vanishing silently. Read-only.
 */
export async function listRecent(token: string, q: string, max = 25, f: typeof fetch = fetch, opts: { skip?: ReadonlySet<string>; stats?: { failed: number }; sleep?: (ms: number) => Promise<void> } = {}): Promise<GmailMessage[]> {
  const auth = { authorization: `Bearer ${token}` }; const sleep = opts.sleep ?? wait;
  const l = await getWithRetry(f, `${GMAIL}/messages?${new URLSearchParams({ q, maxResults: String(Math.min(max, 50)) })}`, auth, sleep); if (!l.ok) throw await googleFailure(l, "Gmail list");
  const ids = ((await l.json()) as { messages?: { id: string }[] }).messages ?? []; const out: GmailMessage[] = [];
  for (const { id } of ids) {
    if (opts.skip?.has(id)) continue;
    const r = await getWithRetry(f, `${GMAIL}/messages/${id}?format=full`, auth, sleep);
    if (r.ok) out.push(parseMessage(await r.json())); else if (opts.stats) opts.stats.failed++;
  }
  return out;
}
/** Creates a Gmail DRAFT in the Yaqeen mailbox. Never sends. Only called for a draft whose approval hash matched. */
export async function createDraft(token: string, d: { to: string; subject: string; body: string; threadId?: string }, f: typeof fetch = fetch): Promise<string> {
  if (/[\r\n]/.test(d.to + d.subject)) throw new Error("Header injection blocked");
  const raw = Buffer.from([`To: ${d.to}`, `From: ${MAILBOX}`, `Subject: ${d.subject}`, "Content-Type: text/plain; charset=UTF-8", "", d.body].join("\r\n")).toString("base64url");
  const r = await gmailFetch(f, `${GMAIL}/drafts`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ message: { raw, threadId: d.threadId } }) });
  if (!r.ok) throw await googleFailure(r, "Gmail draft"); return ((await r.json()) as { id: string }).id;
}

/** Exchanges the one-time code from Google for a refresh token. The caller seals it immediately; it is never returned to the browser. */
export async function exchangeCode(o: { clientId: string; clientSecret: string; code: string; redirectUri: string }, f: typeof fetch = fetch): Promise<{ refreshToken: string; accessToken: string; scopes: string[] }> {
  const r = await f(GOOGLE_TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, code: o.code, redirect_uri: o.redirectUri, grant_type: "authorization_code" }) });
  if (!r.ok) throw new Error(`Google code exchange failed (${r.status})`);
  const j = (await r.json()) as { refresh_token?: string; access_token?: string; scope?: string };
  if (!j.refresh_token || !j.access_token) throw new Error("Google returned no refresh token (revoke access and connect again)");
  return { refreshToken: j.refresh_token, accessToken: j.access_token, scopes: (j.scope ?? "").split(" ").filter(Boolean) };
}
export async function profileEmail(token: string, f: typeof fetch = fetch): Promise<string> {
  const r = await gmailFetch(f, `${GMAIL}/profile`, { headers: { authorization: `Bearer ${token}` } }); if (!r.ok) throw new Error(`Gmail profile failed (${r.status})`);
  return ((await r.json()) as { emailAddress: string }).emailAddress.toLowerCase();
}
