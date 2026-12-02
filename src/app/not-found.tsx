import Link from "next/link";
import { btn } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative px-5 pb-8 pt-44 text-center lg:pt-56">
      <p className="font-arabic text-[clamp(6rem,22vw,14rem)] font-semibold leading-none text-white/[0.06]" aria-hidden>
        ٤٠٤
      </p>
      <h1 className="display -mt-8 text-[clamp(2.5rem,7vw,5rem)]">Page not found.</h1>
      <p className="mx-auto mt-5 max-w-sm text-silver">The page you&apos;re looking for has moved or no longer exists.</p>
      <Link href="/shop" className={btn("primary", "lg", "mt-10")}>Browse the shop</Link>
    </div>
  );
}
