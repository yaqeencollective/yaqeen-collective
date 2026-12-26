import { NextRequest, NextResponse } from "next/server";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";
import { TOKEN_RE, hashToken } from "@/lib/campaign";

/** One-click unsubscribe from the link in an email we sent. The token is single purpose and only its hash is stored. Always answers the same, so it reveals nothing. */
export async function POST(req: NextRequest) {
  if (!(await allowRequest(req, "wd_unsub", 20, 900))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  const b = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const t = typeof b?.token === "string" ? b.token : "";
  if (!TOKEN_RE.test(t)) return NextResponse.json({ error: "This link is not valid." }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Please email support@yaqeencollective.com and we will remove you." }, { status: 503 });
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { data } = await db.from("waitlist_entries").update({ status: "unsubscribed", consent: false, unsubscribed_at: new Date().toISOString() }).eq("unsubscribe_token_hash", hashToken(t)).neq("status", "removed").select("id,campaign,email");
    const e = data?.[0] as { id: string; campaign: string | null; email: string } | undefined;
    if (e) {
      await db.from("waitlist_events").insert({ entry_id: e.id, campaign: e.campaign, kind: "consent_withdrawn", note: "unsubscribed through the email link", actor: "visitor" });
      await db.from("subscribers").update({ status: "unsubscribed" }).eq("email", e.email);
    }
  } catch { return NextResponse.json({ error: "Something went wrong. Please email support@yaqeencollective.com." }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
