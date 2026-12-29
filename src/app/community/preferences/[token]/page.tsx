import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PreferencesForm } from "@/components/preferences-form";
import { DEFAULT_TOPICS } from "@/lib/community";

export const metadata: Metadata = { title: "Your preferences | Yaqeen Collective", robots: { index: false, follow: false } };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Prefs({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token) || process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) notFound();
  const { createServerClient } = await import("@/lib/supabase/server");
  const { data: s } = await createServerClient().from("subscribers").select("status,topics,interests").eq("unsubscribe_token", token).maybeSingle();
  if (!s) notFound();
  return (
    <div className="wrap max-w-xl py-24">
      <h1 className="t-display text-white">Your preferences.</h1>
      <p className="t-lead mt-5">{s.status === "unsubscribed" ? "You are currently unsubscribed. You can rejoin any time from the community page." : "Choose what you would like to hear about from Yaqeen Collective."}</p>
      {s.status !== "unsubscribed" && <PreferencesForm token={token} topics={{ ...DEFAULT_TOPICS, ...(s.topics ?? {}) }} interests={s.interests ?? []} />}
    </div>
  );
}
export default function Page(props: { params: Promise<{ token: string }> }) { return <Suspense fallback={null}><Prefs params={props.params} /></Suspense>; }
