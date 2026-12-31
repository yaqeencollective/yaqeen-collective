import "server-only";
import { approve, propose } from "./agents/approvals";
import { marketingDecision, parseAutomation, type AutomationConfig } from "./automation";
import { planJourneyProposals, type OrderRow, type SendRow, type SubRow } from "./journey-worker";
import { renderEmail, type TemplateKind } from "./campaign-emails";
import { deliver, emailConfigured } from "./email";
import site from "../../data/site.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
const JOURNEY_TEMPLATES = ["welcome", "launch", "ramadan", "retention", "reactivation", "review_request", "back_in_stock", "early_access_invitation", "preorder_launch"];

/** Creates approval proposals for journey steps that are due. Never sends. Safe to run on every wake-up: the plan is idempotent. */
export async function proposeJourneys(db: Db, now = new Date()): Promise<{ proposed: number; autoApproved?: number }> {
  const { data: cfg } = await db.from("site_content").select("value").eq("key", "config.journeys").maybeSingle();
  if (!cfg?.value) return { proposed: 0 };
  const since = new Date(now.getTime() - 14 * 86_400_000).toISOString();
  const [subs, orders, sends, done] = await Promise.all([
    db.from("subscribers").select("email,status,confirmed_at,first_name,unsubscribe_token").limit(20000),
    db.from("orders").select("email,paid_at,total_pence,refunded_pence,payment_status").eq("payment_status", "paid").not("stripe_session_id", "like", "cs_test_%").limit(20000),
    db.from("email_outbox").select("to_email,created_at").in("template", JOURNEY_TEMPLATES).eq("status", "sent").gte("created_at", since).limit(20000),
    db.from("ai_approvals").select("action").eq("action_type", "journey_email").limit(50000),
  ]);
  const doneKeys = new Set<string>(((done.data ?? []) as { action: { dedupeKey?: string } }[]).map((r) => r.action?.dedupeKey).filter((k): k is string => Boolean(k)));
  const plan = planJourneyProposals({ config: cfg.value, subs: (subs.data ?? []) as SubRow[], orders: (orders.data ?? []) as OrderRow[], sends: (sends.data ?? []) as SendRow[], doneKeys, now });
  const auto = parseAutomation((await db.from("site_content").select("value").eq("key", "config.automation").maybeSingle()).data?.value);
  const jmode = (cfg.value ?? {}) as Record<string, string>;
  const subBy = new Map(((subs.data ?? []) as SubRow[]).map((s) => [s.email.trim().toLowerCase(), s]));
  const sentRecent = ((sends.data ?? []) as SendRow[]).map((s) => ({ toEmail: s.to_email.trim().toLowerCase(), at: s.created_at }));
  let proposed = 0, autoApproved = 0;
  for (const p of plan) {
    try {
      const { id, hash } = await propose(db, { agentKey: "retention", kind: "email_draft", title: `${p.title} to ${p.email.replace(/^(.).*(@.*)$/, "$1***$2")}`, actionType: "journey_email",
        action: { journey: p.journey, stepId: p.stepId, template: p.template, email: p.email, firstName: p.firstName, dedupeKey: p.dedupeKey }, reason: p.reason, riskLevel: "low", expectedBenefit: "Keeps customers and subscribers informed without extra work." });
      proposed++;
      // Inside the founder's one-time approved rules the proposal is approved by the rules (still bound to the exact action hash). Otherwise it waits for the founder.
      if (jmode[p.journey] === "auto") {
        const sb = subBy.get(p.email); const d = marketingDecision(auto, { journey: p.journey, category: p.journey === "welcome" ? "welcome" : p.journey === "winback" ? "newsletter" : "newsletter", recipient: { email: p.email, status: sb?.status ?? null, confirmedAt: sb?.confirmed_at ?? null, unsubscribedAt: null } }, sentRecent, now);
        if (d.ok) { const r = await approve(db, id, hash, `rules:v${auto.rulesVersion}`, now); if (r.ok) autoApproved++; }
      }
    } catch { /* one failed proposal must not stop the rest */ }
  }
  return { proposed, autoApproved };
}

/** Sends ONLY journey emails the founder has approved. Re-checks status at send time; duplicates are blocked by the outbox key. */
export async function sendApprovedJourneys(db: Db, now = new Date()): Promise<{ sent: number; skipped: number }> {
  if (!emailConfigured()) return { sent: 0, skipped: 0 };
  const auto: AutomationConfig = parseAutomation((await db.from("site_content").select("value").eq("key", "config.automation").maybeSingle()).data?.value);
  if (auto.paused) return { sent: 0, skipped: 0 };   // emergency stop: approved emails wait, nothing is lost
  const { data } = await db.from("ai_approvals").select("id,action").eq("action_type", "journey_email").eq("status", "approved").limit(50);
  let sent = 0, skipped = 0;
  for (const row of (data ?? []) as { id: string; action: { template: TemplateKind; email: string; firstName?: string | null; dedupeKey: string } }[]) {
    const a = row.action; const finish = () => db.from("ai_approvals").update({ status: "executed" }).eq("id", row.id).eq("status", "approved");
    const { data: sub } = await db.from("subscribers").select("status,unsubscribe_token").eq("email", a.email).maybeSingle();
    const consent = sub?.status === "subscribed";
    if (sub && sub.status !== "subscribed" && sub.status !== "pending") { await finish(); skipped++; continue; }     // unsubscribed since approval: do not send
    const unsub = sub?.unsubscribe_token ? `${SITE()}/community/preferences/${sub.unsubscribe_token}` : null;
    const em = renderEmail(a.template, { firstName: a.firstName ?? null, unsubscribeUrl: unsub, consent, link: null, preferencesUrl: unsub });
    if (!em.ok) { skipped++; continue; }                                                                           // stays approved; visible in the queue
    const r = await deliver(db, a.template, { to: a.email, subject: em.subject, text: em.text, html: em.html, replyTo: site.brand.supportEmail }, { dedupeKey: `journey:${a.dedupeKey}` });
    if (r.sent || r.status === "skipped") { await finish(); r.sent ? sent++ : skipped++; } else skipped++;
    void now;
  }
  return { sent, skipped };
}
