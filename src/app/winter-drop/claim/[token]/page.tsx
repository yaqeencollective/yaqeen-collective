import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClaimClient } from "./claim-client";
import { REDEEM_MESSAGES, TOKEN_RE, campaignVisible, canRedeem, hashToken, redemptionOpen } from "@/lib/campaign";
import { loadCampaign } from "@/lib/campaign-config";
import { collectingCustomerData } from "@/lib/launch-flags";
import { dbReady } from "@/lib/db-ready";

export const metadata: Metadata = { title: "Your early access", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function Claim({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await loadCampaign("winter-drop");
  if (!c || !campaignVisible(c) || !TOKEN_RE.test(token)) notFound();
  let message: string | null = REDEEM_MESSAGES.disabled; let first = ""; let colour = ""; let size = "";
  // Nothing about the person is looked up unless early access purchases are genuinely open (founder switch, customer-data switch, database).
  if (redemptionOpen(c) && collectingCustomerData() && dbReady()) {
    const { createServerClient } = await import("@/lib/supabase/server");
    const { data: e } = await createServerClient().from("waitlist_entries").select("id,email,status,campaign,first_name,colour,size,redeem_expires_at,redeemed_at,redeem_started_at").eq("invite_token_hash", hashToken(token)).maybeSingle();
    if (!e || e.campaign !== c.key) notFound();
    const r = canRedeem(e, c, new Date());
    message = r.ok ? null : REDEEM_MESSAGES[r.reason]; first = e.first_name ?? ""; colour = e.colour ?? ""; size = e.size ?? "";
  }
  return (
    <div className="wrap top-pad pb-24"><div className="max-w-xl pt-12 md:pt-20">
      <h1 className="t-hero text-white">{first ? `${first}, your early access.` : "Your early access."}</h1>
      {message ? <p className="t-lead mt-6">{message}</p> : <ClaimClient token={token} colour={colour} size={size} priceLabel={c.earlyAccessPence ? `£${(c.earlyAccessPence / 100).toFixed(2)}` : ""} handle={c.productHandle ?? ""} />}
    </div></div>
  );
}
export default function Page(props: { params: Promise<{ token: string }> }) { return <Suspense><Claim {...props} /></Suspense>; }
