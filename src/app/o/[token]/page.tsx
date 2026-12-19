import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getProduct } from "@/lib/commerce";
import { dbReady } from "@/lib/db-ready";
import { hashToken, TOKEN_RE } from "@/lib/gift";
import { linkState, type LinkKind } from "@/lib/outreach/landing";
import { OutreachLeadForm } from "@/components/outreach-lead-form";
import { Mark } from "@/components/logo";

/** Personalised outbound link. Private by design: never indexed, never linked, no referrer. Shows only what the founder approved on the link. */
export const metadata: Metadata = { title: "Yaqeen Collective", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

function Message({ title, text }: { title: string; text: string }) {
  return <div className="mx-auto max-w-xl text-center"><Mark metal className="mx-auto h-24" /><h1 className="t-display mt-10">{title}</h1><p className="t-lead mt-4">{text}</p><Link href="/" className="link mt-8 inline-flex">Visit Yaqeen Collective</Link></div>;
}
const FORM: Record<LinkKind, { value: "interest" | "quote_request" | "gift_claim" | "callback"; label: string }[]> = {
  wholesale: [{ value: "quote_request", label: "Request a private quote" }, { value: "callback", label: "Ask us to call you" }],
  corporate_gifting: [{ value: "quote_request", label: "Request a private quote" }, { value: "callback", label: "Ask us to call you" }],
  nikah_gifting: [{ value: "quote_request", label: "Request a private quote" }, { value: "interest", label: "Tell us more about your event" }],
  event_sponsorship: [{ value: "interest", label: "Start a conversation" }, { value: "callback", label: "Ask us to call you" }],
  affiliate: [{ value: "interest", label: "I am interested" }, { value: "callback", label: "Ask us to call you" }],
  creator_gift: [{ value: "interest", label: "I am interested" }],
};

async function Landing({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invalid = <Message title="This link isn't valid." text="Please check the link we sent you, or reply to our email." />;
  if (!TOKEN_RE.test(token) || !dbReady()) return invalid;
  const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
  const { data: l } = await db.from("crm_landing_links").select("id,status,expires_at,kind,headline,intro,featured_handles,gift_handle,gift_max_qty,qty_options").eq("token_hash", await hashToken(token)).maybeSingle();
  const st = linkState(l);
  if (st === "expired" || st === "revoked") return <Message title="This link has expired." text="Reply to our email and we'll be happy to help." />;
  if (st !== "ok" || !l) return invalid;
  const kind = l.kind as LinkKind;
  const feats = (await Promise.all((l.featured_handles as string[]).map((h) => getProduct(h)))).filter((p) => p && p.availableForSale);
  const gift = l.gift_handle ? await getProduct(l.gift_handle) : null;
  const kinds = [...FORM[kind], ...(gift && l.gift_max_qty > 0 && gift.availableForSale ? [{ value: "gift_claim" as const, label: `Receive ${gift.title}` }] : [])];
  return (
    <div className="mx-auto max-w-5xl">
      <Mark metal className="h-16" />
      <h1 className="t-hero mt-8">{l.headline}</h1>
      {l.intro && <p className="t-lead mt-5 max-w-xl">{l.intro}</p>}
      {feats.length > 0 && <ul className="mt-10 grid gap-6 sm:grid-cols-3">{feats.map((p) => p && <li key={p.handle}><Link href={`/products/${p.handle}`} className="link">{p.title}</Link></li>)}</ul>}
      <p className="t-small mb-12 mt-6 max-w-xl">Prices and quantities are agreed privately by email. This page does not place an order.</p>
      <OutreachLeadForm token={token} kinds={kinds} qtyOptions={l.qty_options ?? []} giftTitle={gift?.title ?? null} giftMax={l.gift_max_qty ?? 0} />
    </div>
  );
}
export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <div className="wrap top-pad pb-24 pt-10"><Suspense fallback={null}><Landing params={params} /></Suspense></div>;
}
