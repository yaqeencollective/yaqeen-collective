"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReturnFocus } from "@/lib/use-return-focus";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchProducts, type SearchEntry } from "@/lib/search";
import { IconArrow, IconClose, IconSearch } from "./ui/icons";
import type { NavLink } from "@/lib/content/types";

const POPULAR = ["Shemagh", "Thobe", "Kufi", "Prayer mat"];

/**
 * Predictive search: full-screen dialog (Radix: focus trap, scroll lock, Esc) with instant results from a
 * pre-built index, arrow-key navigation, and ⌘K / Ctrl-K to open from anywhere.
 */
export function SearchOverlay({
  open,
  onOpenChange,
  entries,
  suggestions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: SearchEntry[];
  suggestions: NavLink[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const rf = useReturnFocus();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const results = useMemo(() => searchProducts(entries, q, 8), [entries, q]);
  const close = () => onOpenChange(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange]);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    if (active >= 0 && results[active]) {
      close();
      router.push(`/products/${results[active].handle}`);
      return;
    }
    const v = q.trim();
    if (!v) return;
    close();
    router.push(`/search?q=${encodeURIComponent(v)}`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!results.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % results.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i <= 0 ? results.length - 1 : i - 1)); }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setQ(""); setActive(-1); } }}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => { rf.remember(); e.preventDefault(); input.current?.focus(); }}
          onCloseAutoFocus={rf.onCloseAutoFocus}
          className="dlg-fade fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-black"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className="wrap pb-16">
            <form onSubmit={go} role="search" className="flex h-[var(--bar-h)] items-center gap-3 border-b border-line transition-colors focus-within:border-gold">
              <IconSearch size={20} className="shrink-0 text-ash" />
              <input
                ref={input}
                value={q}
                onChange={(e) => { setQ(e.target.value); setActive(-1); }}
                onKeyDown={onKeyDown}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Search products"
                aria-label="Search products"
                role="combobox"
                aria-expanded={results.length > 0}
                style={{ outline: "none" }}
                aria-controls="search-results"
                aria-activedescendant={active >= 0 ? `sr-${active}` : undefined}
                className="min-w-0 flex-1 bg-transparent text-[1.25rem] font-medium tracking-[-0.02em] text-white placeholder:text-ash focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              <Dialog.Close aria-label="Close search" className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10">
                <IconClose size={20} />
              </Dialog.Close>
            </form>

            <div className="mx-auto max-w-3xl pt-8">
              {q.trim() === "" ? (
                <>
                  <p className="t-label">Popular</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {POPULAR.map((t) => (
                      <button key={t} type="button" onClick={() => { setQ(t); input.current?.focus(); }} className="press rounded-full border border-line-strong px-4 py-2 text-[14px] font-medium text-white transition-colors hover:border-white">
                        {t}
                      </button>
                    ))}
                  </div>
                  <p className="t-label mt-10">Browse</p>
                  <ul className="mt-2">
                    {suggestions.map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} onClick={close} className="t-sub flex items-center justify-between border-b border-line py-4 text-white transition-opacity hover:opacity-60">
                          {l.label}
                          <IconArrow size={18} className="text-ash" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : results.length === 0 ? (
                <p className="t-lead">No results for &ldquo;{q.trim()}&rdquo;. Try a different word, or browse the shop.</p>
              ) : (
                <>
                  <ul id="search-results" role="listbox" aria-label="Results">
                    {results.map((r, i) => (
                      <li key={r.handle} role="none">
                        <Link
                          id={`sr-${i}`}
                          role="option"
                          aria-selected={i === active}
                          href={`/products/${r.handle}`}
                          onClick={close}
                          className={`flex items-center gap-4 border-b border-line py-3 transition-[opacity,background-color] ${i === active ? "bg-white/[0.05]" : "hover:opacity-70"}`}
                        >
                          <span className="relative h-16 w-16 shrink-0 overflow-hidden bg-obsidian">
                            {r.image && <Image src={r.image} alt="" fill sizes="64px" className="object-cover" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-medium text-white">{r.title}</span>
                            <span className="block truncate text-[13px] text-silver">{r.subtitle ?? r.type}</span>
                          </span>
                          <span className="tabular shrink-0 text-[14px] text-silver">{r.available ? r.price : "Sold out"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <button type="submit" onClick={go} className="link mt-6 text-[15px]">
                    See all results <IconArrow size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
