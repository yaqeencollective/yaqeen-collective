import Link from "next/link";
import { btn } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="wrap top-pad pb-24 pt-16">
      <p className="t-label">404</p>
      <h1 className="t-display mt-4">Page not found.</h1>
      <p className="t-lead mt-5 max-w-sm">The page you&apos;re looking for has moved or no longer exists.</p>
      <Link href="/shop" className={btn("primary", "lg", "mt-10")}>Browse the shop</Link>
    </div>
  );
}
