"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBag } from "@/context/bag-context";
import { IconBag, IconHome, IconShop, IconStar } from "./ui/icons";

/** Native-style floating tab bar (mobile). Hidden on product pages, where the buy bar takes over. */
export function Dock() {
  const pathname = usePathname();
  const { state, dispatch } = useBag();
  const count = state.items.reduce((n, i) => n + i.quantity, 0);

  if (pathname.startsWith("/products/") || pathname.startsWith("/cart")) return null;

  const tabs = [
    { label: "Home", href: "/", Icon: IconHome, active: pathname === "/" },
    {
      label: "Shop",
      href: "/shop",
      Icon: IconShop,
      active: pathname.startsWith("/shop") || pathname.startsWith("/collections"),
    },
    { label: "Story", href: "/pages/about", Icon: IconStar, active: pathname.startsWith("/pages") },
  ];

  const item =
    "relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[22px] py-2.5 text-[10.5px] font-medium transition-[background-color,color,transform] duration-300 ease-[var(--ease-ios)] active:scale-95";

  return (
    <nav
      aria-label="Tabs"
      className="fixed inset-x-3 bottom-3 z-30 lg:hidden"
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="glass flex items-stretch gap-1 rounded-[28px] p-1.5 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)]">
        {tabs.map(({ label, href, Icon, active }) => (
          <Link
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`${item} ${active ? "bg-white/12 text-snow" : "text-silver"}`}
          >
            <Icon size={22} className={active ? "text-gold" : ""} />
            {label}
          </Link>
        ))}
        <button
          onClick={() => dispatch({ type: "OPEN" })}
          aria-label={`Open bag${count ? `, ${count} items` : ""}`}
          className={`${item} text-silver`}
        >
          <span className="relative">
            <IconBag size={22} />
            {count > 0 && (
              <span key={count} className="animate-pop absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9.5px] font-bold text-black">
                {count}
              </span>
            )}
          </span>
          Bag
        </button>
      </div>
    </nav>
  );
}
