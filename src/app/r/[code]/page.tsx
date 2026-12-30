import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { isReferralCode } from "@/lib/customer-referral";
import { loadReferralConfig } from "@/lib/referral-service";
import { referralsLive } from "@/lib/customer-referral";
import { CopyCode } from "@/components/copy-code";

export const metadata: Metadata = { title: { absolute: "A friend sent you something | Yaqeen Collective" }, robots: { index: false, follow: false } };

async function Body({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const cfg = await loadReferralConfig();
  const live = isReferralCode(code) && referralsLive(cfg);
  return (
    <main className="font-apple min-h-[80svh] bg-heritage-ivory text-heritage-obsidian">
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 py-20 lg:grid-cols-[1.2fr_1fr] lg:gap-24 lg:py-32">
        <div>
          <Image src="/brand/mark-email-dark.png" alt="Yaqeen Collective" width={96} height={125} className="h-16 w-auto" />
          <h1 className="mt-12 text-[clamp(2.8rem,9vw,6rem)] font-medium leading-[0.95] tracking-[-0.055em]">{live ? <>A friend thinks<br />you will like Yaqeen.</> : <>Yaqeen<br />Collective.</>}</h1>
        </div>
        <div className="self-end">
          {live ? (
            <>
              <p className="max-w-sm text-[1.1rem] leading-relaxed text-heritage-stone">Enter this code at checkout for £{(cfg.friendOffPence / 100).toFixed(0)} off your first order of £{(cfg.minOrderPence / 100).toFixed(0)} or more.</p>
              <CopyCode code={code} />
              <Link href="/shop" className="press mt-8 inline-flex min-h-[3.5rem] items-center rounded-full bg-heritage-obsidian px-9 text-[1.02rem] font-medium text-heritage-ivory">Shop Yaqeen</Link>
              <p className="mt-6 max-w-sm text-[0.82rem] leading-relaxed text-heritage-stone">One use per new customer. Cannot be combined with other offers. Not valid on pre-orders.</p>
            </>
          ) : (
            <>
              <p className="max-w-sm text-[1.1rem] leading-relaxed text-heritage-stone">This invitation is not active at the moment. You are very welcome to look around.</p>
              <Link href="/shop" className="press mt-8 inline-flex min-h-[3.5rem] items-center rounded-full bg-heritage-obsidian px-9 text-[1.02rem] font-medium text-heritage-ivory">Shop Yaqeen</Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
export default function Page(props: { params: Promise<{ code: string }> }) { return <div className="top-pad"><Suspense fallback={<div className="min-h-[100svh]" aria-hidden />}><Body params={props.params} /></Suspense></div>; }
