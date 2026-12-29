import { loadCommunityConfig } from "@/lib/community-config";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { btn } from "@/components/ui/button";
import { IconCheck } from "@/components/ui/icons";
import { ClearBag } from "./clear-bag";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

async function Reference({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  if (!session_id) return null;
  return (
    <p className="mt-6 text-meta text-ash">
      Reference <span className="font-mono text-silver">{session_id.slice(-10).toUpperCase()}</span>
    </p>
  );
}

/** A Stripe TEST session (cs_test_) must never read as a real purchase: it says plainly that nothing was charged and nothing will be sent. */
async function Heading({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  if (session_id?.startsWith("cs_test_")) return (
    <>
      <h1 className="t-display mt-8">Test order only.</h1>
      <p className="t-lead mt-6 max-w-md">This was a payment test. No money was taken and nothing will be sent. If you did not expect to see this page, please email support@yaqeencollective.com.</p>
    </>
  );
  return (
    <>
      <h1 className="t-display mt-8">Order confirmed.</h1>
      <p className="t-lead mt-6 max-w-md">JazakAllah khair. A confirmation email is on its way, and we&apos;ll send tracking once your order has been dispatched.</p>
    </>
  );
}

async function ReferralInvite({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  if (!session_id || !/^cs_live_[A-Za-z0-9]+$/.test(session_id) || process.env.COMMERCE_PROVIDER !== "supabase") return null;
  try {
    const { loadReferralConfig, ensureReferralCode } = await import("@/lib/referral-service");
    const { referralsLive } = await import("@/lib/customer-referral");
    const cfg = await loadReferralConfig(); if (!referralsLive(cfg)) return null;
    const { getStripeServer } = await import("@/lib/stripe"); const stripe = await getStripeServer(); if (!stripe) return null;
    const sess = await stripe.checkout.sessions.retrieve(session_id);
    const email = sess.customer_details?.email; if (sess.payment_status !== "paid" || !email) return null;
    const { createServerClient } = await import("@/lib/supabase/server");
    const code = await ensureReferralCode(createServerClient() as never, email, cfg); if (!code) return null;
    return <p className="mt-6 max-w-md text-meta text-silver">Know someone who would like Yaqeen? Share <a href={`/r/${code}`} className="underline underline-offset-4">your personal link</a>: they get £{(cfg.friendOffPence / 100).toFixed(0)} off a first order of £{(cfg.minOrderPence / 100).toFixed(0)} or more.</p>;
  } catch { return null; }
}
async function WhatsAppInvite() {
  const cfg = await loadCommunityConfig();
  return cfg.whatsappChannelUrl ? <>You can also <a href="/go/whatsapp/channel?source=order" className="underline underline-offset-4">follow our WhatsApp Channel</a>.</> : null;
}
export default function CheckoutSuccess({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  return (
    <div className="wrap top-pad pb-24 pt-16">
      <ClearBag />
      <span className="animate-pop flex h-12 w-12 items-center justify-center rounded-full border border-gold text-gold">
        <IconCheck size={22} />
      </span>
      <Suspense fallback={<h1 className="t-display mt-8">Thank you.</h1>}>
        <Heading searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <Reference searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <ReferralInvite searchParams={searchParams} />
      </Suspense>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href="/shop" className={btn("primary", "lg")}>Continue shopping</Link>
        <a href="mailto:support@yaqeencollective.com" className={btn("outline", "lg")}>Contact support</a>
      </div>
      <p className="mt-8 text-meta text-silver">Want to hear about new collections first? <Link href="/community?source=order" className="underline underline-offset-4">Join the Yaqeen community</Link>. It is free and never automatic. <Suspense fallback={null}><WhatsAppInvite /></Suspense></p>
    </div>
  );
}
