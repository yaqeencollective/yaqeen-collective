"use client";

import Link from "next/link";
import { btn } from "@/components/ui/button";

/** A failed render or request: plain words, one way to retry, one way out. Nothing here implies a service is running. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="wrap top-pad pb-24 pt-16" role="alert">
      <p className="t-label">Something went wrong</p>
      <h1 className="t-display mt-4">We couldn&apos;t load this page.</h1>
      <p className="t-lead mt-5 max-w-sm">Your bag is safe on this device. Please try again, or head back to the shop.</p>
      <div className="mt-10 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={btn("primary", "lg")}>Try again</button>
        <Link href="/shop" className={btn("outline", "lg")}>Browse the shop</Link>
      </div>
    </div>
  );
}
