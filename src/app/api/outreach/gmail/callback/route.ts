import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import * as gmail from "@/lib/outreach/gmail";

/**
 * Google redirects the founder's browser here. There is no bearer token on this request, so it is authorised by the single-use,
 * 10-minute `state` created by the signed-in admin who started the flow, and by checking that Google signed in as support@ exactly.
 * Any other account is refused and nothing is stored.
 */
export async function GET(req: Request) {
  const u = new URL(req.url); const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const back = (r: string) => NextResponse.redirect(`${site}/admin/outreach?gmail=${r}`, { status: 303, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  const state = u.searchParams.get("state"); const code = u.searchParams.get("code");
  if (u.searchParams.get("error") || !state || !code) return back("denied");
  try {
    const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
    const hash = createHash("sha256").update(state).digest("hex");
    const { data: st } = await db.from("oauth_states").update({ used_at: new Date().toISOString() }).eq("state_hash", hash).is("used_at", null).gt("expires_at", new Date().toISOString()).select("user_id").maybeSingle();
    if (!st) return back("expired");
    const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID ?? ""; const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? ""; const key = process.env.GMAIL_TOKEN_KEY ?? "";
    if (!clientId || !clientSecret || !key) return back("not_configured");
    const t = await gmail.exchangeCode({ clientId, clientSecret, code, redirectUri: `${site}/api/outreach/gmail/callback` });
    const email = await gmail.profileEmail(t.accessToken);
    if (email !== gmail.MAILBOX) return back("wrong_account");
    await db.from("integration_connections").upsert({ provider: "gmail", account_email: email, sealed_refresh_token: gmail.seal(t.refreshToken, key), scopes: t.scopes, status: "connected", connected_by: st.user_id, connected_at: new Date().toISOString(), last_error: null });
    await db.from("audit_log").insert({ actor: `admin:${st.user_id}`, action: "gmail.connected", subject: "gmail", detail: { scopes: t.scopes } });
    return back("connected");
  } catch { return back("error"); }
}
