import { NextResponse } from "next/server";
import { loadCommunityConfig } from "@/lib/community-config";
import { cleanText } from "@/lib/community";
import { allowRequest } from "@/lib/rate-limit";

/** Outbound WhatsApp click. Logged anonymously (kind, source, campaign), then redirected to the official link the founder set. A click is NOT a membership. */
export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params; const u = new URL(req.url);
  if (kind !== "channel" && kind !== "group") return NextResponse.redirect(new URL("/community", u), 302);
  const cfg = await loadCommunityConfig(); const target = kind === "channel" ? cfg.whatsappChannelUrl : cfg.whatsappGroupUrl;
  if (!target) return NextResponse.redirect(new URL("/community", u), 302);   // no link configured: never a dead or invented link
  if (await allowRequest(req, "wa_click", 30, 600)) {
    try {
      const { createServerClient } = await import("@/lib/supabase/server");
      await createServerClient().from("community_events").insert({ kind: kind === "channel" ? "whatsapp_channel_click" : "whatsapp_group_click", source: cleanText(u.searchParams.get("source")), campaign: cleanText(u.searchParams.get("campaign"), 60) });
    } catch { /* tracking never blocks the visitor */ }
  }
  return NextResponse.redirect(target, 302);
}
