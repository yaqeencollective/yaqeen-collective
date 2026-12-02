"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBag } from "@/context/bag-context";
import type { Announcement, NavLink } from "@/lib/content/types";
import type { SearchEntry } from "@/lib/search";
import { Logo } from "./logo";
import { SearchOverlay } from "./search-overlay";
import { IconBag, IconClose, IconMenu, IconSearch } from "./ui/icons";

const SECONDARY: NavLink[] = [
  { label: "FAQ", href: "/pages/faq" },
  { label: "Shipping", href: "/pages/shipping" },
  { label: "Returns", href: "/pages/returns" },
  { label: "Contact", href: "/pages/contact" },
];

const iconBtn =
  "relative flex h-10 w-10 items-center justify-center rounded-full text-white transition-[background-color,opacity] duration-300 ease-[var(--ease-ios)] hover:bg-white/10 active:opacity-60";

export function Nav({
  links,
  announcement,
  entries,
}: {
  links: NavLink[];
  announcement: Announcement;
  entries: SearchEntry[];
}) {
  const pathname = usePathname();
  const { state, dispatch } = useBag();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // the menu is only "open" for the path it was opened on, so navigating closes it without an effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt === pathname;
  const count = state.items.reduce((n, i) => n + i.quantity, 0);
  const showAnn = announcement.enabled && announcement.text.trim() !== "";
  const overHero = pathname === "/" && !scrolled && !menuOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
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

  const annEl = showAnn ? (
    <p className="flex h-9 items-center justify-center border-b border-line bg-obsidian px-4 text-[12.5px] font-medium tracking-[-0.005em] text-white/80">
      {announcement.href ? (
        <Link href={announcement.href} className="truncate transition-colors hover:text-white">
          {announcement.text}
        </Link>
      ) : (
        <span className="truncate">{announcement.text}</span>
      )}
    </p>
  ) : null;

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-40 transition-transform duration-500 ease-[var(--ease-ios)]"
        style={{ transform: scrolled && showAnn ? "translateY(-2.25rem)" : "none" }}
      >
        {annEl}
        <div
          className={`transition-[background-color,border-color,backdrop-filter] duration-500 ease-[var(--ease-ios)] ${
            overHero ? "border-b border-transparent bg-transparent" : "border-b border-line bg-black/90 backdrop-blur-xl backdrop-saturate-150"
          } ${menuOpen ? "!bg-black" : ""}`}
        >
          <div className="wrap grid h-[var(--bar-h)] grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
            <Link href="/" aria-label="Yaqeen Collective — home" className="justify-self-start py-3 text-white">
              <Logo className="h-[13px] w-auto md:h-[14px]" />
            </Link>

            <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
              {links.map((l) => {
                const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href + "/"));
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`text-[13.5px] font-medium tracking-[-0.005em] transition-colors duration-300 ${active ? "text-white" : "text-white/65 hover:text-white"}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center justify-self-end gap-0.5 sm:gap-1">
              <button onClick={() => setSearchOpen(true)} aria-label="Search" className={iconBtn}>
                <IconSearch size={21} />
              </button>
              <button
                onClick={() => dispatch({ type: "OPEN" })}
                aria-label={`Open bag${count ? `, ${count} item${count === 1 ? "" : "s"}` : ""}`}
                className={iconBtn}
              >
                <IconBag size={21} />
                {count > 0 && (
                  <span key={count} className="animate-pop absolute right-0.5 top-0.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-white px-[3px] text-[9.5px] font-semibold leading-none text-black">
                    {count}
                  </span>
                )}
              </button>
              <button
                onClick={() => setOpenAt(menuOpen ? null : pathname)}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                className={`${iconBtn} lg:hidden`}
              >
                {menuOpen ? <IconClose size={21} /> : <IconMenu size={21} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Full-screen menu (below desktop width) */}
      <div
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className={`fixed inset-0 z-[39] flex flex-col bg-black pb-10 transition-opacity duration-400 ease-[var(--ease-ios)] lg:hidden ${
          menuOpen ? "visible opacity-100" : "invisible opacity-0 [transition:opacity_.4s,visibility_0s_.4s]"
        }`}
        style={{ paddingTop: "calc(var(--bar-h) + 2rem)" }}
      >
        <nav className="wrap flex flex-1 flex-col justify-center gap-0.5" aria-label="Menu">
          {links.map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              className="t-display block py-1.5 text-white transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)]"
              style={{
                fontSize: "clamp(2.25rem, 10vw, 3.25rem)",
                transitionDelay: menuOpen ? `${60 + i * 45}ms` : "0ms",
                opacity: menuOpen ? 1 : 0,
                transform: menuOpen ? "none" : "translateY(14px)",
              }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="wrap">
          <ul className="grid grid-cols-2 gap-y-3 border-t border-line pt-6 text-[15px] text-silver">
            {SECONDARY.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        entries={entries}
        suggestions={links.filter((l) => l.href.startsWith("/collections") || l.href === "/shop")}
      />
    </>
  );
}
