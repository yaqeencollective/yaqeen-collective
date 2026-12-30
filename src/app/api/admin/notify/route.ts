import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { sendPush, vapid } from "@/lib/push";
import { sendDailyBriefing } from "@/lib/daily-briefing";

/** Notification controls for the founder: the push public key, device registration, and test sends (email briefing and push). */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => NextResponse.json({ key: (await vapid(db)).publicKey }));
}
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as { op?: string; subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } } | null;
    if (b?.op === "subscribe") {
      const s = b.subscription; if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth || !/^https:\/\//.test(s.endpoint)) return bad("That device registration is not valid.");
      const { error } = await db.from("push_subscriptions").upsert({ endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, user_id: userId, active: true }, { onConflict: "endpoint" });
      if (error) return bad("Could not save this device.", 500); await audit(db, userId, "push.subscribe", "device"); return NextResponse.json({ ok: true });
    }
    if (b?.op === "test_push") { const n = await sendPush(db, { title: "Yaqeen", body: "Test notification: push is working.", url: "/admin/growth" }); return n ? NextResponse.json({ ok: true, reached: n }) : bad("No device was reached. Turn push on from the app first.", 409); }
    if (b?.op === "test_briefing") { const r = await sendDailyBriefing(db, new Date(), { test: true }); await audit(db, userId, "notify.test_briefing", r.sent ? "sent" : "not sent"); return NextResponse.json(r); }
    return bad("Unknown operation.");
  });
}
