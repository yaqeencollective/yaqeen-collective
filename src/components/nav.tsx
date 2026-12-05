"use client";

import site from "../../data/site.json";
import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBag } from "@/context/bag-context";
import type { Announcement, NavLink } from "@/lib/content/types";
import type { SearchEntry } from "@/lib/search";
import { BrandLockup } from "./logo";
import { useReturnFocus } from "@/lib/use-return-focus";
import { SearchOverlay } from "./search-overlay";
import { IconBag, IconClose, IconMenu, IconSearch } from "./ui/icons";

const SECONDARY: NavLink[] = [
  { label: "FAQ", href: "/pages/faq" },
  { label: "Shipping", href: "/pages/shipping" },
  { label: "Returns", href: "/pages/returns" },
  { label: "Contact", href: "/pages/contact" },
];

const iconBtn =
  "press relative flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors duration-[var(--dur-hover)] hover:bg-white/10";

export function Nav({ links, announcement, entries }: { links: NavLink[]; announcement: Announcement; entries: SearchEntry[] }) {
  const pathname = usePathname();
  const { state, dispatch } = useBag();
  const rf = useReturnFocus();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // the menu is only "open" for the path it was opened on, so navigating closes it without an effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt === pathname;
  const count = state.items.reduce((n, i) => n + i.quantity, 0);
  const showAnn = announcement.enabled && announcement.text.trim() !== "";
  const overHero = pathname === "/" && !scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-40 transition-transform duration-[var(--dur-panel)] ease-[var(--ease-ios)]"
        style={{ transform: scrolled && showAnn ? "translateY(-2.25rem)" : "none" }}
      >
        {showAnn && (
          <p className="flex h-9 items-center justify-center border-b border-line bg-obsidian px-4 text-[12.5px] font-medium tracking-[-0.003em] text-white/80">
            {announcement.href ? (
              <Link href={announcement.href} className="truncate transition-colors hover:text-white">{announcement.text}</Link>
            ) : (
              <span className="truncate">{announcement.text}</span>
            )}
          </p>
        )}
        <div
          className={`transition-[background-color,border-color,backdrop-filter] duration-[var(--dur-panel)] ease-[var(--ease-ios)] ${
            overHero ? "border-b border-transparent bg-transparent" : "border-b border-line bg-black/90 backdrop-blur-xl backdrop-saturate-150"
          }`}
        >
          <div className="wrap grid h-[var(--bar-h)] grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
            <Link href="/" aria-label="Yaqeen Collective, home" className="press -mx-2.5 justify-self-start px-2.5 py-2 text-white">
              <BrandLockup />
            </Link>

            <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
              {links.map((l) => {
                const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href + "/"));
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`t-nav -my-2.5 py-2.5 transition-colors duration-[var(--dur-hover)] ${active ? "text-white" : "text-white/65 hover:text-white"}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>

            <div className="-mr-2 flex items-center justify-self-end gap-0.5">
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
                  <span key={count} className="animate-pop absolute right-1 top-1 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-white px-[3px] text-[9.5px] font-semibold leading-none text-black">
                    {count}
                  </span>
                )}
              </button>
              <button onClick={() => setOpenAt(pathname)} aria-label="Open menu" aria-haspopup="dialog" className={`${iconBtn} lg:hidden`}>
                <IconMenu size={21} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Full-screen menu (below desktop width) */}
      <Dialog.Root open={menuOpen} onOpenChange={(o) => setOpenAt(o ? pathname : null)}>
        <Dialog.Portal>
          <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={rf.remember} onCloseAutoFocus={rf.onCloseAutoFocus} className="dlg-fade fixed inset-0 z-[55] flex flex-col overflow-y-auto bg-black lg:hidden">
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <div className="wrap flex h-[var(--bar-h)] shrink-0 items-center justify-between border-b border-line">
              <Link href="/" aria-label="Yaqeen Collective, home" className="-mx-2.5 px-2.5 py-2 text-white"><BrandLockup /></Link>
              <Dialog.Close aria-label="Close menu" className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10">
                <IconClose size={21} />
              </Dialog.Close>
            </div>
            <nav className="wrap flex flex-1 flex-col justify-center gap-0.5 py-6" aria-label="Menu">
              {links.map((l, i) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="t-display block py-1.5 text-white [animation:rise_.7s_var(--ease-out-expo)_both]"
                  style={{ fontSize: "clamp(2.25rem, 10vw, 3.5rem)", animationDelay: `${60 + i * 45}ms` }}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="wrap pb-10">
              <ul className="grid grid-cols-2 gap-y-1 border-t border-line pt-4 text-[15px] text-silver">
                {SECONDARY.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="block py-2 transition-colors hover:text-white">{l.label}</Link>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-5 text-[14px] text-silver">
                <a href="mailto:support@yaqeencollective.com" className="transition-colors hover:text-white">support@yaqeencollective.com</a>
                <span className="flex gap-4">
                  {site.social.instagram && <a href={site.social.instagram} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">Instagram</a>}
                  {site.social.tiktok && <a href={site.social.tiktok} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">TikTok</a>}
                </span>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <SearchOverlay
        open={searchOpen}
        onOpenChange={setSearchOpen}
        entries={entries}
        suggestions={links.filter((l) => l.href.startsWith("/collections") || l.href === "/shop")}
      />
    </>
  );
}
