import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

export default async function CheckoutSuccess({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;

  return (
    <div className="mx-auto max-w-2xl px-6 py-28 text-center lg:px-10">
      {/* Check icon */}
      <div className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-zinc-700"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>

      <h1 className="text-3xl font-bold tracking-tight">Order confirmed</h1>
      <p className="mt-4 text-base font-light leading-relaxed text-zinc-500">
        JazakAllah khair for your order. A confirmation email is on its way to you.
      </p>

      {session_id && (
        <p className="mt-3 text-xs text-zinc-400">
          Reference: <span className="font-mono">{session_id.slice(-12).toUpperCase()}</span>
        </p>
      )}

      <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
        <Link
          href="/"
          className="rounded-full bg-black px-8 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-80"
        >
          Continue shopping
        </Link>
        <a
          href="mailto:support@yaqeencollective.com"
          className="text-sm text-zinc-500 transition-colors hover:text-gold"
        >
          Need help? Contact us
        </a>
      </div>
    </div>
  );
}
