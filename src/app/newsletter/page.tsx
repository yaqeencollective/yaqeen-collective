import type { Metadata } from "next";
import Link from "next/link";
import { getConfig } from "@/lib/content";
import { NewsletterForm } from "@/components/newsletter-form";
import { Mark } from "@/components/logo";

export const metadata: Metadata = {
  title: "Join the list",
  description: "New arrivals, restocks and Ramadan & Eid collections from Yaqeen Collective — sent sparingly.",
  alternates: { canonical: "/newsletter" },
};

export default async function NewsletterPage() {
  const { newsletter: n } = await getConfig();
  return (
    <section className="wrap top-pad flex min-h-[85svh] flex-col justify-center pb-16">
      <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center">
        <Mark metal className="h-[clamp(6rem,16vw,9rem)]" />
        <h1 className="t-display mt-10">{n.headline}</h1>
        {n.incentive.enabled && <p className="t-sub mt-4 text-gold">{n.incentive.label}</p>}
        <p className="t-lead mt-4">{n.body}</p>
        <div className="mt-10 w-full text-left"><NewsletterForm config={n} source="landing" /></div>
        <p className="t-small mt-8">
          Read our <Link href="/pages/shipping" className="underline underline-offset-4">delivery</Link> and <Link href="/pages/returns" className="underline underline-offset-4">returns</Link> information, or <Link href="/shop" className="underline underline-offset-4">keep browsing</Link>.
        </p>
      </div>
    </section>
  );
}
