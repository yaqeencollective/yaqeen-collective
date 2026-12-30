import "server-only";
import { propose } from "./agents/approvals";
import { deliver, emailConfigured } from "./email";
import { dueJumuah, JUMUAH_EMAILS, renderJumuahEmail } from "./jumuah-email";
import site from "../../data/site.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
const BATCH = 150;

/** Creates ONE approval for this Friday's email (never sends). Idempotent: a second run finds the proposal and does nothing. */
export async function proposeJumuah(db: Db, now = new Date()): Promise<{ proposed: boolean }> {
  const e = dueJumuah(now); if (!e) return { proposed: false };
  const { data: existing } = await db.from("ai_approvals").select("id,action").eq("action_type", "jumuah_email").limit(500);
  if ((existing ?? []).some((r: { action: { date?: string } }) => r.action?.date === e.date)) return { proposed: false };
  const { count } = await db.from("subscribers").select("email", { count: "exact", head: true }).eq("status", "subscribed");
  await propose(db, { agentKey: "retention", kind: "email_draft", title: `Friday Jumu'ah email, ${e.date}: "${e.subject}"`, actionType: "jumuah_email",
    action: { date: e.date, subject: e.subject, audience: "confirmed community subscribers", recipients: count ?? 0 },
    reason: `Weekly Jumu'ah reminder for the email community (${count ?? 0} subscribed). Quotation verified in data/whatsapp-plan.json. Preview it with "Send me a test" in the Content tab. Approving sends it to everyone subscribed, once; it is never sent without this approval.`,
    riskLevel: "normal", expectedBenefit: "A reason for the community to open Yaqeen mail every Friday." });
  return { proposed: true };
}

/** Sends approved Friday emails to subscribed people in batches (the cron calls this repeatedly). One send per person per Friday (outbox key). */
export async function sendApprovedJumuah(db: Db, now = new Date()): Promise<{ sent: number; done: boolean }> {
  if (!emailConfigured()) return { sent: 0, done: false };
  const { data } = await db.from("ai_approvals").select("id,action").eq("action_type", "jumuah_email").eq("status", "approved").limit(5);
  let sent = 0; let done = true;
  for (const row of (data ?? []) as { id: string; action: { date: string } }[]) {
    const e = JUMUAH_EMAILS.find((x) => x.date === row.action.date); if (!e) continue;
    const { data: subs } = await db.from("subscribers").select("email,first_name,unsubscribe_token").eq("status", "subscribed").limit(20000);
    let left = BATCH, remaining = 0;
    for (const s of (subs ?? []) as { email: string; first_name: string | null; unsubscribe_token: string | null }[]) {
      const key = `jumuah:${e.date}:${s.email}`;
      const { data: dup } = await db.from("email_outbox").select("id").eq("dedupe_key", key).limit(1);
      if (dup?.length) continue;
      if (left <= 0) { remaining++; continue; }
      const unsub = s.unsubscribe_token ? `${SITE()}/community/preferences/${s.unsubscribe_token}` : null;
      const em = renderJumuahEmail(e, { firstName: s.first_name, unsubscribeUrl: unsub });
      const r = await deliver(db, "jumuah", { to: s.email, subject: em.subject, text: em.text, html: em.html, replyTo: site.brand.supportEmail }, { dedupeKey: key });
      if (r.sent) sent++; left--;
    }
    if (remaining === 0) await db.from("ai_approvals").update({ status: "executed" }).eq("id", row.id).eq("status", "approved"); else done = false;
  }
  void now; return { sent, done };
}
