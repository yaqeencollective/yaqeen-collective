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
    <p className="mt-5 text-xs text-ash">
      Reference <span className="font-mono text-silver">{session_id.slice(-10).toUpperCase()}</span>
    </p>
  );
}

export default function CheckoutSuccess({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  return (
    <div className="relative isolate overflow-hidden px-5 pb-8 pt-40 text-center lg:pt-52">
      <ClearBag />
      <div aria-hidden className="absolute left-1/2 top-24 -z-10 h-[50vmin] w-[80vmin] -translate-x-1/2 rounded-full opacity-70" style={{ background: "radial-gradient(closest-side, rgba(197,172,128,0.18), transparent)" }} />
      <div className="animate-pop mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gold text-black">
        <IconCheck size={34} strokeWidth={2.4} />
      </div>
      <h1 className="display mt-10 text-[clamp(2.75rem,8vw,6rem)]">Order confirmed.</h1>
      <p className="mx-auto mt-6 max-w-md text-lg leading-relaxed text-silver">
        JazakAllah khair. A confirmation email is on its way, and we&apos;ll send tracking once your order has been dispatched.
      </p>
      <Suspense>
        <Reference searchParams={searchParams} />
      </Suspense>
      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/shop" className={btn("primary", "lg")}>Continue shopping</Link>
        <a href="mailto:support@yaqeencollective.com" className={btn("outline", "lg")}>Contact support</a>
      </div>
    </div>
  );
}
