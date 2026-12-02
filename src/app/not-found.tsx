import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="font-serif text-4xl">Page not found</h1>
      <p className="mt-3 text-stone">The page you&apos;re looking for has moved or no longer exists.</p>
      <Link href="/shop" className="mt-8 inline-block rounded-full bg-charcoal px-6 py-3 text-sm text-ivory">Browse the shop</Link>
    </div>
  );
}
