"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReturnFocus } from "@/lib/use-return-focus";
import { usePresence } from "@/lib/use-presence";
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
  origin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: SearchEntry[];
  suggestions: NavLink[];
  /** Centre of the control that opened it ("x y" in px): the overlay grows out of there. */
  origin?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const rf = useReturnFocus();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const pres = usePresence(open, 200);
  // A fresh open always starts empty, even when it interrupts the previous close (the dialog is still mounted then, so the
  // autofocus reset below never fires). Adjusting state during render is React's documented pattern for this.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setQ(""); setActive(-1); }
  }
  // Opened from the keyboard (⌘K) it appears instantly: repeated keyboard actions should never wait on an animation.
  const [viaKey, setViaKey] = useState(false);
  const results = useMemo(() => searchProducts(entries, q, 8), [entries, q]);
  const close = () => onOpenChange(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setViaKey(true);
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
    <Dialog.Root open={pres.mounted} onOpenChange={(o) => { onOpenChange(o); if (!o) setViaKey(false); }}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => { rf.remember(); e.preventDefault(); setQ(""); setActive(-1); input.current?.focus(); }}
          onCloseAutoFocus={rf.onCloseAutoFocus}
          data-shown={pres.shown}
          style={{ "--ov-origin": origin ?? "100% 0" } as React.CSSProperties}
          className={`ov-pop fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-black ${viaKey ? "ov-instant" : ""}`}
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
                  <p className="t-label ov-item" style={{ "--i": 1 } as React.CSSProperties}>Popular</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {POPULAR.map((t, i) => (
                      <span key={t} className="ov-item" style={{ "--i": 2 + i * 0.6 } as React.CSSProperties}>
                        <button type="button" onClick={() => { setQ(t); input.current?.focus(); }} className="press min-h-11 rounded-full border border-line-strong px-4 text-meta font-medium text-white transition-[border-color] duration-[var(--dur-hover)] hover:border-white">
                          {t}
                        </button>
                      </span>
                    ))}
                  </div>
                  <p className="t-label ov-item mt-10" style={{ "--i": 4 } as React.CSSProperties}>Browse</p>
                  <ul className="mt-2">
                    {suggestions.map((l, i) => (
                      <li key={l.href} className="ov-item" style={{ "--i": 4.5 + i * 0.6 } as React.CSSProperties}>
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
                            <span className="block truncate text-ui font-medium text-white">{r.title}</span>
                            <span className="block truncate text-meta text-silver">{r.subtitle ?? r.type}</span>
                          </span>
                          <span className="tabular shrink-0 text-meta text-silver">{r.available ? r.price : r.label ?? "Currently unavailable"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <button type="submit" onClick={go} className="link mt-6 text-ui">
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
