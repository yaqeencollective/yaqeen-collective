import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import * as gmail from "@/lib/outreach/gmail";
import { effectOf, planSync } from "@/lib/outreach/sync";

/**
 * Gmail connection for support@yaqeencollective.com ONLY. Read-only sync and drafts: this route cannot send mail (gmail.ts has no send function).
 * Refresh tokens are sealed with AES-256-GCM (GMAIL_TOKEN_KEY) before they are stored and are never returned to the browser.
 * Messages are stored only when they involve a person already in the CRM; every other message in the mailbox is ignored.
 */
const env = () => ({ clientId: process.env.GOOGLE_OAUTH_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? "", key: process.env.GMAIL_TOKEN_KEY ?? "", site: (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "") });
const missing = () => { const e = env(); return [!e.clientId && "GOOGLE_OAUTH_CLIENT_ID", !e.clientSecret && "GOOGLE_OAUTH_CLIENT_SECRET", !e.key && "GMAIL_TOKEN_KEY", !e.site && "NEXT_PUBLIC_SITE_URL"].filter(Boolean) as string[]; };
export const redirectUri = () => `${env().site}/api/outreach/gmail/callback`;

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const { data } = await db.from("integration_connections").select("account_email,status,scopes,connected_at,last_sync_at,last_error").eq("provider", "gmail").maybeSingle();
    return NextResponse.json({ connected: data?.status === "connected", connection: data ?? null, missingSettings: missing(), mailbox: gmail.MAILBOX, scopes: gmail.SCOPES, canSend: false, redirectUri: env().site ? redirectUri() : null });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const body = (await req.json().catch(() => ({}))) as { action?: string }; const e = env();
    if (body.action === "start") {
      const m = missing(); if (m.length) return bad(`Not set up yet: ${m.join(", ")} must be added to the server settings first.`, 409);
      const state = randomBytes(24).toString("base64url");
      await db.from("oauth_states").insert({ state_hash: createHash("sha256").update(state).digest("hex"), user_id: userId, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
      await audit(db, userId, "gmail.connect.start", "gmail");
      return NextResponse.json({ url: gmail.authUrl({ clientId: e.clientId, redirectUri: redirectUri(), state }) });
    }
    if (body.action === "disconnect") { await db.from("integration_connections").update({ status: "disconnected", sealed_refresh_token: "revoked" }).eq("provider", "gmail"); await audit(db, userId, "gmail.disconnect", "gmail"); return NextResponse.json({ ok: true }); }
    if (body.action === "sync") {
      const m = missing(); if (m.length) return bad("Gmail is not set up yet.", 409);
      const { data: conn } = await db.from("integration_connections").select("sealed_refresh_token,status").eq("provider", "gmail").maybeSingle();
      if (!conn || conn.status !== "connected") return bad("Gmail is not connected.", 409);
      try {
        const token = await gmail.refreshAccessToken({ clientId: e.clientId, clientSecret: e.clientSecret, refreshToken: gmail.unseal(conn.sealed_refresh_token, e.key) });
        const [msgs, { data: contacts }, { data: have }] = await Promise.all([gmail.listRecent(token, "newer_than:14d -in:spam -in:trash", 50), db.from("crm_contacts").select("email,organisation_id").not("email", "is", null), db.from("crm_communications").select("gmail_message_id").not("gmail_message_id", "is", null).limit(5000)]);
        const plan = planSync(msgs, (contacts ?? []).map((c: { email: string; organisation_id: string }) => ({ email: c.email, organisationId: c.organisation_id })), new Set((have ?? []).map((h: { gmail_message_id: string }) => h.gmail_message_id)));
        for (const p of plan.plans) {
          const { error } = await db.from("crm_communications").insert({ organisation_id: p.organisationId, contact_email: p.contactEmail, direction: p.direction, subject: p.subject, gmail_thread_id: p.threadId, gmail_message_id: p.gmailMessageId, kind: p.kind, occurred_at: p.occurredAt });
          if (error) continue; // unique message id: already recorded
          const fx = effectOf(p.event);
          if (fx.suppress) await db.from("crm_suppressions").upsert({ value: p.contactEmail, reason: fx.suppress });
          if (fx.orgStatus) await db.from("crm_organisations").update({ status: fx.orgStatus, updated_at: new Date().toISOString() }).eq("id", p.organisationId);
        }
        await db.from("integration_connections").update({ last_sync_at: new Date().toISOString(), last_error: null }).eq("provider", "gmail");
        await audit(db, userId, "gmail.sync", "gmail", { recorded: plan.plans.length, ignored: plan.ignored });
        return NextResponse.json({ ok: true, recorded: plan.plans.length, ignored: plan.ignored, needsReview: plan.needsReview.length, stopped: plan.plans.filter((p) => ["opt_out", "bounce", "complaint", "decline", "reply"].includes(p.kind)).length });
      } catch (err) {
        const msg = err instanceof Error ? err.message.slice(0, 200) : "Sync failed";
        await db.from("integration_connections").update({ last_error: msg, ...(/refresh failed \(40[01]\)/.test(msg) ? { status: "needs_reauth" } : {}) }).eq("provider", "gmail");
        return bad(`Sync failed: ${msg}`, 502);
      }
    }
    return bad("Unknown action.");
  });
}
