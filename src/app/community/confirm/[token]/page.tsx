import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";

export const metadata: Metadata = { title: "Confirm your place | Yaqeen Collective", robots: { index: false, follow: false } };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Confirm({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let ok = false;
  if (UUID.test(token) && process.env.COMMERCE_PROVIDER === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
      const { data: s } = await db.from("subscribers").select("id,status").eq("confirm_token", token).maybeSingle();
      if (s && s.status !== "unsubscribed") {
        if (s.status !== "subscribed") {
          await db.from("subscribers").update({ status: "subscribed", confirmed_at: new Date().toISOString() }).eq("id", s.id);
          await db.from("consent_events").insert({ subscriber_id: s.id, action: "confirm", text_shown: "Confirmed by email link", source: "email" });
        }
        ok = true;
      }
    } catch { ok = false; }
  }
  const cfg = await loadCommunityConfig();
  return (
    <div className="wrap max-w-xl py-24">
      <h1 className="t-display text-white">{ok ? "You're in." : "This link is not valid."}</h1>
      <p className="t-lead mt-5">{ok ? "Thank you for confirming. You will hear from us first about new collections, early access and offers." : "It may have expired or already been replaced. You can join again from the community page."}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {ok && cfg.whatsappChannelUrl && <a href="/go/whatsapp/channel?source=confirmation" className="press inline-flex min-h-12 items-center rounded-full bg-white px-8 text-ui font-medium text-black">Follow us on WhatsApp</a>}
        <Link href={ok ? "/shop" : "/community"} className="press inline-flex min-h-12 items-center rounded-full border border-line-strong px-8 text-ui text-white">{ok ? "Explore the collection" : "Join the community"}</Link>
      </div>
    </div>
  );
}
export default function Page(props: { params: Promise<{ token: string }> }) { return <Suspense fallback={null}><Confirm params={props.params} /></Suspense>; }
