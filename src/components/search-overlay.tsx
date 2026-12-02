"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchProducts, type SearchEntry } from "@/lib/search";
import { IconArrow, IconClose, IconSearch } from "./ui/icons";
import type { NavLink } from "@/lib/content/types";

/** Full-screen search: instant results from a pre-built index, Enter opens the full results page. */
export function SearchOverlay({
  open,
  onClose,
  entries,
  suggestions,
}: {
  open: boolean;
  onClose: () => void;
  entries: SearchEntry[];
  suggestions: NavLink[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const results = useMemo(() => searchProducts(entries, q, 8), [entries, q]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => input.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    if (!v) return;
    onClose();
    router.push(`/search?q=${encodeURIComponent(v)}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      aria-hidden={!open}
      inert={!open}
      className={`fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-black transition-opacity duration-300 ease-[var(--ease-ios)] ${
        open ? "visible opacity-100" : "invisible opacity-0 [transition:opacity_.3s,visibility_0s_.3s]"
      }`}
    >
      <div className="wrap pb-16">
        <form onSubmit={go} role="search" className="flex h-[var(--bar-h)] items-center gap-3 border-b border-line">
          <IconSearch size={20} className="shrink-0 text-ash" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Search"
            aria-label="Search products"
            className="min-w-0 flex-1 bg-transparent text-[1.25rem] font-medium tracking-[-0.02em] text-white placeholder:text-ash focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          <button type="button" onClick={onClose} aria-label="Close search" className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10">
            <IconClose size={20} />
          </button>
        </form>

        <div className="mx-auto max-w-3xl pt-8">
          {q.trim() === "" ? (
            <>
              <p className="t-label">Browse</p>
              <ul className="mt-4">
                {suggestions.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={onClose} className="t-sub flex items-center justify-between border-b border-line py-4 text-white transition-opacity hover:opacity-60">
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
              <ul>
                {results.map((r) => (
                  <li key={r.handle}>
                    <Link href={`/products/${r.handle}`} onClick={onClose} className="flex items-center gap-4 border-b border-line py-3 transition-opacity hover:opacity-70">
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
    </div>
  );
}
