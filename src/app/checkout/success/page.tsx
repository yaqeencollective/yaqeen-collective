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
    <p className="mt-6 text-[13px] text-ash">
      Reference <span className="font-mono text-silver">{session_id.slice(-10).toUpperCase()}</span>
    </p>
  );
}

export default function CheckoutSuccess({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  return (
    <div className="wrap top-pad pb-24 pt-16">
      <ClearBag />
      <span className="animate-pop flex h-12 w-12 items-center justify-center rounded-full border border-gold text-gold">
        <IconCheck size={22} />
      </span>
      <h1 className="t-display mt-8">Order confirmed.</h1>
      <p className="t-lead mt-6 max-w-md">
        JazakAllah khair. A confirmation email is on its way, and we&apos;ll send tracking once your order has been dispatched.
      </p>
      <Suspense>
        <Reference searchParams={searchParams} />
      </Suspense>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href="/shop" className={btn("primary", "lg")}>Continue shopping</Link>
        <a href="mailto:support@yaqeencollective.com" className={btn("outline", "lg")}>Contact support</a>
      </div>
    </div>
  );
}
