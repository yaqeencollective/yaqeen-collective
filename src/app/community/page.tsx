import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { loadCommunityConfig } from "@/lib/community-config";
import { CommunityJoin } from "@/components/community-join";
import { Mark } from "@/components/logo";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/community.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/community.png"] },
  title: "Join the Yaqeen community",
  description: "Early access to new collections, member offers, giveaways and a first look at what is coming next from Yaqeen Collective.",
  alternates: { canonical: "/community" },
};
const BENEFITS = ["Early access to new collections", "Member offers", "Giveaways", "A first look at what is coming next"];

async function Body() {
  const cfg = await loadCommunityConfig();
  return (
    <section className="border-t border-line">
      <div className="wrap grid gap-12 py-[var(--space-section)] md:grid-cols-2 md:items-start md:gap-16">
        <div>
          <p className="t-label mb-4">Yaqeen Collective</p>
          <h1 className="t-display max-w-[14ch] text-white">You&apos;re invited.</h1>
          <p className="t-lead mt-5 max-w-lg">Join the Yaqeen community for early access to new collections, exclusive offers, giveaways and a first look at what&apos;s coming next.</p>
          <ul className="mt-8 grid max-w-lg gap-3 text-ui text-silver">{BENEFITS.map((b) => <li key={b} className="border-t border-line pt-3">{b}</li>)}</ul>
        </div>
        <div>
          <CommunityJoin whatsappChannel={Boolean(cfg.whatsappChannelUrl)} />
          <p className="t-small mt-6 !text-ash">Free to join. We write sparingly and you choose what you hear about. See our <Link href="/pages/privacy" className="underline underline-offset-4">privacy notice</Link>.</p>
        </div>
      </div>
    </section>
  );
}
export default function CommunityPage() {
  return (
    <div className="top-pad">
      <div className="wrap flex justify-center pt-10"><Mark metal className="h-[clamp(5rem,12vw,7rem)]" /></div>
      <Suspense fallback={null}><Body /></Suspense>
    </div>
  );
}
