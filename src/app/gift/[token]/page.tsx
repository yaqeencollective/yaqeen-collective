import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getProduct, type Product } from "@/lib/commerce";
import { dbReady } from "@/lib/db-ready";
import { hashToken, inviteState, TOKEN_RE } from "@/lib/gift";
import { GiftClaimForm, type GiftChoice } from "@/components/gift-claim-form";
import { Mark } from "@/components/logo";

/** Private by design: never indexed, never linked, no referrer leakage. */
export const metadata: Metadata = {
  title: "A gift from Yaqeen",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-xl text-center">
      <Mark metal className="mx-auto h-24" />
      <h1 className="t-display mt-10">{title}</h1>
      <p className="t-lead mt-4">{text}</p>
      <Link href="/" className="link mt-8 inline-flex">Visit Yaqeen Collective</Link>
    </div>
  );
}

async function Gift({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invalid = <Message title="This invitation isn't valid." text="Please check the link we sent you, or reply to our email." />;
  if (!TOKEN_RE.test(token) || !dbReady()) return invalid;

  const { createServerClient } = await import("@/lib/supabase/server");
  const { data: inv } = await createServerClient().from("gift_invites").select("status,expires_at,allowed_handles").eq("token_hash", await hashToken(token)).maybeSingle();
  const state = inviteState(inv);
  if (state === "claimed") return <Message title="This gift has been claimed." text="Thank you — it's being prepared. Questions? support@yaqeencollective.com" />;
  if (state === "expired") return <Message title="This invitation has expired." text="Reply to our email and we'll be happy to help." />;
  if (state !== "ok" || !inv) return invalid;

  const products = (await Promise.all(inv.allowed_handles.map((h: string) => getProduct(h)))).filter((p): p is Product => Boolean(p));
  const choices: GiftChoice[] = products
    .map((p) => ({ handle: p.handle, title: p.title, image: p.images[0]?.url, variants: p.variants.filter((v) => v.availableForSale).map((v) => ({ id: v.id, title: v.title })) }))
    .filter((c) => c.variants.length > 0);
  if (!choices.length) return <Message title="Your gift is being restocked." text="Nothing is available to choose right now — we'll be in touch." />;

  return (
    <div className="mx-auto max-w-3xl">
      <Mark metal className="h-20" />
      <h1 className="t-hero mt-8">A gift from Yaqeen.</h1>
      <p className="t-lead mt-5 max-w-xl">Thank you for the work you do. Choose a piece below — it&apos;s yours, with our compliments.</p>
      <p className="t-small mt-4 max-w-xl">
        There is no obligation to post or promote anything. If you do choose to share it, please make clear that it was a gift (for example #gifted or #ad), as UK advertising rules ask. Your address is used only to send this gift.
      </p>
      <h2 className="t-title mb-8 mt-14">Claim your gift.</h2>
      <GiftClaimForm token={token} choices={choices} />
    </div>
  );
}

export default function GiftPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="wrap top-pad pb-24 pt-10">
      <Suspense fallback={null}><Gift params={params} /></Suspense>
    </div>
  );
}
