import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import * as gmail from "@/lib/outreach/gmail";
import { contactQueries, effectOf, planSync } from "@/lib/outreach/sync";
import { allowRequest } from "@/lib/rate-limit";
import { checkGmailDraftRelease } from "@/lib/outreach/draft-release";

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
    const body = (await req.json().catch(() => ({}))) as { action?: string; draftId?: string }; const e = env();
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
      // Repeated or simultaneous presses were bursting Gmail's per-user rate limit (403). One sync per 20 seconds is plenty.
      if (!(await allowRequest(req, "gmail_sync", 1, 20))) return bad("A sync only just ran. Wait about 20 seconds and press it once.", 429);
      try {
        const token = await gmail.refreshAccessToken({ clientId: e.clientId, clientSecret: e.clientSecret, refreshToken: gmail.unseal(conn.sealed_refresh_token, e.key) });
        const [{ data: contacts }, { data: have }] = await Promise.all([db.from("crm_contacts").select("email,organisation_id").not("email", "is", null), db.from("crm_communications").select("gmail_message_id").not("gmail_message_id", "is", null).limit(5000)]);
        const known = new Set<string>((have ?? []).map((h: { gmail_message_id: string }) => h.gmail_message_id));
        // Ask Gmail only for mail to or from people already in the CRM, and never re-read a message already recorded.
        const stats = { failed: 0 }; const seen = new Set<string>(); const msgs: gmail.GmailMessage[] = [];
        for (const q of contactQueries((contacts ?? []).map((c: { email: string }) => c.email))) for (const m of await gmail.listRecent(token, q, 50, fetch, { skip: known, stats })) if (!seen.has(m.id)) { seen.add(m.id); msgs.push(m); }
        const plan = planSync(msgs, (contacts ?? []).map((c: { email: string; organisation_id: string }) => ({ email: c.email, organisationId: c.organisation_id })), known);
        for (const p of plan.plans) {
          const { error } = await db.from("crm_communications").insert({ organisation_id: p.organisationId, contact_email: p.contactEmail, direction: p.direction, subject: p.subject, gmail_thread_id: p.threadId, gmail_message_id: p.gmailMessageId, kind: p.kind, occurred_at: p.occurredAt });
          if (error) continue; // unique message id: already recorded
          const fx = effectOf(p.event);
          if (fx.suppress) await db.from("crm_suppressions").upsert({ value: p.contactEmail, reason: fx.suppress });
          if (fx.orgStatus) await db.from("crm_organisations").update({ status: fx.orgStatus, updated_at: new Date().toISOString() }).eq("id", p.organisationId);
        }
        await db.from("integration_connections").update({ last_sync_at: new Date().toISOString(), last_error: null }).eq("provider", "gmail");
        await audit(db, userId, "gmail.sync", "gmail", { recorded: plan.plans.length, ignored: plan.ignored, unreadable: stats.failed, queries: contactQueries((contacts ?? []).map((c: { email: string }) => c.email)).length });
        return NextResponse.json({ ok: true, recorded: plan.plans.length, ignored: plan.ignored, unreadable: stats.failed, needsReview: plan.needsReview.length, stopped: plan.plans.filter((p) => ["opt_out", "bounce", "complaint", "decline", "reply"].includes(p.kind)).length });
      } catch (err) {
        const msg = err instanceof Error ? err.message.slice(0, 200) : "Sync failed";
        await db.from("integration_connections").update({ last_error: msg, ...(/refresh failed \(40[01]\)/.test(msg) ? { status: "needs_reauth" } : {}) }).eq("provider", "gmail");
        return bad(`Sync failed: ${msg}`, 502);
      }
    }
    if (body.action === "create_draft") {
      // Puts ONE approved, unchanged draft into the Gmail Drafts folder. It is not sent; the founder reviews and sends it from Gmail themselves.
      const m = missing(); if (m.length) return bad("Gmail is not set up yet.", 409);
      if (typeof body.draftId !== "string" || !/^[0-9a-f-]{36}$/.test(body.draftId)) return bad("Choose a draft.");
      const [{ data: conn }, { data: d }] = await Promise.all([db.from("integration_connections").select("sealed_refresh_token,status").eq("provider", "gmail").maybeSingle(), db.from("crm_drafts").select("id,status,to_address,subject,body,approval_id,organisation_id").eq("id", body.draftId).maybeSingle()]);
      if (!conn || conn.status !== "connected") return bad("Gmail is not connected.", 409);
      if (!d) return bad("Draft not found.", 404);
      const [{ data: a }, { data: sup }, { data: made }] = await Promise.all([
        d.approval_id ? db.from("ai_approvals").select("status,action,action_hash,approved_hash").eq("id", d.approval_id).maybeSingle() : Promise.resolve({ data: null }),
        db.from("crm_suppressions").select("value"),
        db.from("crm_communications").select("id").eq("approval_id", d.approval_id ?? "00000000-0000-0000-0000-000000000000").eq("direction", "note").like("subject", "Gmail draft created%").limit(1)]);
      const ok = checkGmailDraftRelease(d, a, (sup ?? []).map((x: { value: string }) => x.value), (made ?? []).length > 0);
      if (!ok.ok) return bad(ok.reason, 409);
      try {
        const token = await gmail.refreshAccessToken({ clientId: e.clientId, clientSecret: e.clientSecret, refreshToken: gmail.unseal(conn.sealed_refresh_token, e.key) });
        const gid = await gmail.createDraft(token, { to: d.to_address, subject: d.subject, body: d.body });
        await db.from("crm_communications").insert({ organisation_id: d.organisation_id ?? null, contact_email: d.to_address, direction: "note", kind: "message", subject: `Gmail draft created: ${d.subject}`.slice(0, 200), body: `Placed in the Gmail Drafts folder (draft id ${gid}). Not sent.`, approval_id: d.approval_id, occurred_at: new Date().toISOString() });
        await audit(db, userId, "gmail.draft.created", body.draftId, { to: d.to_address });
        return NextResponse.json({ ok: true, sent: false, note: "Created in your Gmail Drafts folder. Review it there; nothing was sent." });
      } catch (err) {
        const msg = err instanceof Error ? err.message.slice(0, 200) : "Draft failed";
        await db.from("integration_connections").update({ last_error: msg, ...(/refresh failed \(40[01]\)/.test(msg) ? { status: "needs_reauth" } : {}) }).eq("provider", "gmail");
        return bad(`Could not create the Gmail draft: ${msg}`, 502);
      }
    }
    return bad("Unknown action.");
  });
}
