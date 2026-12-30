"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { NewsletterConfig } from "@/lib/content/types";
import type { SignupView } from "@/lib/signup";
import { promptDue } from "@/lib/newsletter";
import { NewsletterForm } from "./newsletter-form";
import { IconClose } from "./ui/icons";

const KEY = "yaqeen-nl-prompt";
const QUIET = [/^\/newsletter/, /^\/community/, /^\/ramadan/, /^\/gift/, /^\/partnerships/, /^\/cart/, /^\/checkout/, /^\/products\//]; // never interrupt buying

/**
 * Quiet sign-up card. Appears once — only after the visitor has stayed (delay) AND read down the page (scroll),
 * never on first paint, never while buying, and not again for `cooldownDays` after being shown or dismissed.
 * Not modal: no scroll lock, no focus trap, Esc/close dismisses.
 */
export function NewsletterPrompt({ config, view }: { config: NewsletterConfig; view: SignupView }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { enabled, delaySeconds, scrollPercent, cooldownDays } = config.prompt;
  const blocked = QUIET.some((r) => r.test(path));

  useEffect(() => {
    if (!enabled || !config.enabled || blocked) return;
    if (document.documentElement.dataset.welcomePopup === "on") return;   // the welcome pop-up asks first; never two prompts
    let last: number | null = null;
    try { last = Number(localStorage.getItem(KEY)) || null; } catch { /* storage unavailable */ }
    if (!promptDue(last, Date.now(), cooldownDays)) return;

    let timeUp = false, scrolled = false, shown = false;
    const maybe = () => {
      if (shown || !timeUp || !scrolled) return;
      // The footer sign-up is already on screen — don't double up.
      const f = document.getElementById("footer-signup");
      if (f && f.getBoundingClientRect().top < window.innerHeight) return;
      shown = true;
      setOpen(true);
      try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
    };
    const t = window.setTimeout(() => { timeUp = true; maybe(); }, delaySeconds * 1000);
    const onScroll = () => {
      const doc = document.documentElement;
      const pct = (window.scrollY / Math.max(1, doc.scrollHeight - window.innerHeight)) * 100;
      if (pct >= scrollPercent) { scrolled = true; maybe(); }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.clearTimeout(t); window.removeEventListener("scroll", onScroll); };
  }, [enabled, config.enabled, blocked, delaySeconds, scrollPercent, cooldownDays]);

  if (!open || blocked) return null;
  return (
    <aside
      aria-label="Join the Yaqeen list"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="[animation:rise_420ms_var(--ease-out)_both] fixed inset-x-3 bottom-3 z-40 rounded-[var(--radius-sheet)] border border-line-strong bg-black/95 p-5 shadow-2xl backdrop-blur-xl safe-bottom sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[24rem]"
    >
      <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="press absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-silver hover:text-white">
        <IconClose size={18} />
      </button>
      <h2 className="t-sub pr-8">{view.headline}</h2>
      <p className="t-small mb-4 mt-1.5">{view.body}</p>
      <NewsletterForm config={view} source="prompt" tone="compact" />
    </aside>
  );
}
