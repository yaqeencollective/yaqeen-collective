import { NextResponse } from "next/server";
import { cleanText } from "@/lib/community";
import { allowRequest } from "@/lib/rate-limit";
import { DEFAULT_LINKS, destination, parseLinks } from "@/lib/links";

/** One tap on a link-in-bio destination: counted anonymously by link and traffic source, then redirected. A tap is not a follower, a sign-up or a sale. Never blocks the visitor. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params; const u = new URL(req.url); const source = (cleanText(u.searchParams.get("source")) ?? "direct").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "direct";
  let list = DEFAULT_LINKS.links; const live = process.env.COMMERCE_PROVIDER === "supabase" && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  let db: { from: (t: string) => any } | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (live) { try { const { createServerClient } = await import("@/lib/supabase/server"); db = createServerClient(); const { data } = await db.from("site_content").select("value").eq("key", "config.links").maybeSingle(); list = parseLinks(data?.value ?? null).links; } catch { /* default list */ } }
  const link = list.find((l) => l.id === id && !l.hidden); if (!link) return NextResponse.redirect(new URL("/links", u), 302);
  if (db && source !== "test" && source !== "internal-test" && (await allowRequest(req, "link_click", 60, 600))) { try { await db.from("community_events").insert({ kind: "link_click", campaign: link.id, source }); } catch { /* ignore */ } }
  return NextResponse.redirect(link.href.startsWith("/") ? new URL(destination(link.href, source), u) : link.href, 302);
}
