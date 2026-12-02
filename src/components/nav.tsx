"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useBag } from "@/context/bag-context";
import { Wordmark } from "./wordmark";
import { IconBack, IconBag, IconClose, IconMenu } from "./ui/icons";
import site from "../../data/site.json";

const LINKS = [
  { label: "Shemaghs", href: "/collections/signature-shemaghs" },
  { label: "Thobes", href: "/collections/saudi-thobes" },
  { label: "Kufis", href: "/collections/kufis" },
  { label: "Prayer Essentials", href: "/collections/prayer-essentials" },
  { label: "Our story", href: "/pages/about" },
];

const MENU_MAIN = [{ label: "Shop all", href: "/shop" }, ...LINKS];
const MENU_SECONDARY = [
  { label: "FAQ", href: "/pages/faq" },
  { label: "Shipping", href: "/pages/shipping" },
  { label: "Returns", href: "/pages/returns" },
  { label: "Contact", href: "/pages/contact" },
];

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const { state, dispatch } = useBag();
  const [scrolled, setScrolled] = useState(false);
  // the menu is only "open" for the path it was opened on, so navigating closes it without an effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt === pathname;
  const setMenuOpen = (open: boolean | ((o: boolean) => boolean)) =>
    setOpenAt((cur) => ((typeof open === "function" ? open(cur === pathname) : open) ? pathname : null));
  const count = state.items.reduce((n, i) => n + i.quantity, 0);
  const isProduct = pathname.startsWith("/products/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const solid = scrolled || menuOpen;

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-[background-color,backdrop-filter,border-color] duration-500 ease-[var(--ease-ios)] ${
          solid ? "border-b border-line bg-black/55 backdrop-blur-2xl backdrop-saturate-150" : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-5 lg:h-[68px] lg:px-10">
          <div className="flex items-center gap-3">
            {isProduct && (
              <button
                onClick={() => router.back()}
                aria-label="Back"
                className="glass flex h-10 w-10 items-center justify-center rounded-full text-snow transition-transform active:scale-90 lg:hidden"
              >
                <IconBack size={18} />
              </button>
            )}
            <Link href="/" aria-label="Yaqeen Collective — home" className="py-2">
              <Wordmark />
            </Link>
          </div>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors duration-300 ${
                    active ? "text-snow" : "text-silver hover:text-snow"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => dispatch({ type: "OPEN" })}
              aria-label={`Open bag${count ? `, ${count} item${count === 1 ? "" : "s"}` : ""}`}
              className="glass relative hidden h-10 items-center gap-2 rounded-full pl-3.5 pr-4 text-[13px] font-medium text-snow transition-transform active:scale-95 lg:flex"
            >
              <IconBag size={18} />
              Bag
              {count > 0 && (
                <span key={count} className="animate-pop ml-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-black">
                  {count}
                </span>
              )}
            </button>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="glass flex h-10 w-10 items-center justify-center rounded-full text-snow transition-transform active:scale-90 lg:hidden"
            >
              {menuOpen ? <IconClose size={18} /> : <IconMenu size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen menu (mobile) */}
      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-[35] flex flex-col bg-black/92 px-6 pb-10 pt-24 backdrop-blur-3xl transition-opacity duration-500 ease-[var(--ease-ios)] lg:hidden ${
          menuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <nav className="flex flex-1 flex-col justify-center gap-1" aria-label="Menu">
          {MENU_MAIN.map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              tabIndex={menuOpen ? 0 : -1}
              className="headline block py-2 text-[2.4rem] text-snow transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)]"
              style={{
                transitionDelay: menuOpen ? `${80 + i * 55}ms` : "0ms",
                opacity: menuOpen ? 1 : 0,
                transform: menuOpen ? "none" : "translateY(18px)",
              }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-line pt-6">
          <ul className="grid grid-cols-2 gap-y-3 text-sm text-silver">
            {MENU_SECONDARY.map((l) => (
              <li key={l.href}>
                <Link href={l.href} tabIndex={menuOpen ? 0 : -1} className="hover:text-snow">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <a href={`mailto:${site.brand.supportEmail}`} tabIndex={menuOpen ? 0 : -1} className="mt-6 block text-sm text-gold">
            {site.brand.supportEmail}
          </a>
        </div>
      </div>
    </>
  );
}
