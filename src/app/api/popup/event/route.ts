import { NextResponse } from "next/server";
import { cleanText } from "@/lib/community";
import { allowRequest } from "@/lib/rate-limit";

const KINDS = { impression: "popup_impression", dismiss: "popup_dismiss", details_click: "popup_details_click" } as const;
/** Anonymous pop-up counters: kind, campaign, traffic source and time only. No cookie, no IP stored, no personal data. Rate-limited; tracking never blocks the visitor. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { campaign?: unknown; kind?: unknown; source?: unknown } | null;
  const kind = typeof b?.kind === "string" && b.kind in KINDS ? KINDS[b.kind as keyof typeof KINDS] : null;
  const campaign = typeof b?.campaign === "string" && /^[a-z0-9][a-z0-9-]{1,39}$/.test(b.campaign) ? b.campaign : null;
  if (!kind || !campaign) return NextResponse.json({ ok: false }, { status: 400 });
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ ok: true });
  if (!(await allowRequest(req, "popup_event", 60, 600))) return NextResponse.json({ ok: true });
  try { const { createServerClient } = await import("@/lib/supabase/server"); await createServerClient().from("community_events").insert({ kind, campaign, source: cleanText(b?.source) }); } catch { /* ignore */ }
  return NextResponse.json({ ok: true });
}
