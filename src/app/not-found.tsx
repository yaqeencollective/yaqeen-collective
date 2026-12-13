import Link from "next/link";
import { btn } from "@/components/ui/button";
import { getPublicCollectionHandles } from "@/lib/commerce";

const QUICK = [
  { label: "Shemaghs", href: "/collections/signature-shemaghs" },
  { label: "Thobes", href: "/collections/saudi-thobes" },
  { label: "Kufis", href: "/collections/kufis" },
  { label: "Prayer essentials", href: "/collections/prayer-essentials" },
];

export default async function NotFound() {
  const open = new Set(await getPublicCollectionHandles());
  const quick = QUICK.filter((q) => open.has(q.href.replace("/collections/", "")));
  return (
    <div className="wrap top-pad pb-24 pt-16">
      <p className="t-label">404</p>
      <h1 className="t-display mt-4">Page not found.</h1>
      <p className="t-lead mt-5 max-w-sm">The page you&apos;re looking for has moved or no longer exists.</p>
      <Link href="/shop" className={btn("primary", "lg", "mt-10")}>Browse the shop</Link>
      <ul className="mt-14 max-w-md border-t border-line">
        {quick.map((q) => (
          <li key={q.href} className="border-b border-line">
            <Link href={q.href} className="link flex justify-between py-4 text-row">{q.label}<span aria-hidden>&rarr;</span></Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
