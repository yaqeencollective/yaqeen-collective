import { NextResponse } from "next/server";
import { cleanText } from "@/lib/community";
import { allowRequest } from "@/lib/rate-limit";

/** Anonymous page-view counter for /links by traffic source (no cookie, no IP stored). */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { source?: unknown } | null;
  const source = (cleanText(b?.source) ?? "direct").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "direct";
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY || source === "test" || source === "internal-test") return NextResponse.json({ ok: true });
  if (!(await allowRequest(req, "links_view", 60, 600))) return NextResponse.json({ ok: true });
  try { const { createServerClient } = await import("@/lib/supabase/server"); await createServerClient().from("community_events").insert({ kind: "links_view", campaign: "links", source }); } catch { /* ignore */ }
  return NextResponse.json({ ok: true });
}
