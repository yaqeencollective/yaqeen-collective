"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { attributionFrom, consentGranted, type EventName } from "@/lib/analytics";
import { btn } from "./ui/button";

const KEY = "yaqeen-consent";
const ENABLED = process.env.NEXT_PUBLIC_ANALYTICS === "on";
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);

function ids() {
  let anon = "", session = "";
  try {
    anon = localStorage.getItem("yaqeen-aid") ?? rid(); localStorage.setItem("yaqeen-aid", anon);
    session = sessionStorage.getItem("yaqeen-sid") ?? rid(); sessionStorage.setItem("yaqeen-sid", session);
  } catch { /* storage blocked → no tracking */ }
  return { anon, session };
}

/** Fire-and-forget event. A no-op unless analytics is switched on AND the visitor accepted. */
export function track(name: EventName, data: { handle?: string; valuePence?: number } = {}) {
  if (!ENABLED || typeof window === "undefined") return;
  try { if (!consentGranted(localStorage.getItem(KEY))) return; } catch { return; }
  const { anon, session } = ids();
  if (!anon || !session) return;
  const stored = (() => { try { return JSON.parse(sessionStorage.getItem("yaqeen-attr") ?? "null"); } catch { return null; } })();
  const body = JSON.stringify({ id: rid(), name, anonId: anon, sessionId: session, path: location.pathname, referrer: document.referrer ? new URL(document.referrer).hostname : undefined, attribution: stored ?? undefined, ...data });
  if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) fetch("/api/events", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}

/** Page views + campaign attribution (first-touch for the session) + an equal-weight Accept / Decline notice. Renders nothing when analytics is off. */
export function Analytics() {
  const path = usePathname();
  const [ask, setAsk] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (!ENABLED) return;
    try {
      if (localStorage.getItem(KEY) === null) queueMicrotask(() => setAsk(true));
      const a = attributionFrom(location.search);
      if (a && !sessionStorage.getItem("yaqeen-attr")) sessionStorage.setItem("yaqeen-attr", JSON.stringify(a));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { if (ENABLED) { track("page_view"); first.current = false; } }, [path]);

  const decide = useCallback((analytics: boolean) => {
    try { localStorage.setItem(KEY, JSON.stringify({ analytics, at: Date.now() })); } catch { /* ignore */ }
    setAsk(false);
    if (analytics) track("page_view");
  }, []);

  if (!ENABLED || !ask) return null;
  return (
    <aside role="dialog" aria-label="Analytics preferences" className="fixed inset-x-3 bottom-3 z-[45] rounded-[var(--radius-sheet)] border border-line-strong bg-black/95 p-5 backdrop-blur-xl safe-bottom sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[24rem]">
      <p className="text-[14px] text-white">Help us improve Yaqeen?</p>
      <p className="t-small mt-1.5">With your OK we count visits and which products are viewed, to make the shop better. No advertising trackers, no selling data.</p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => decide(true)} className={btn("primary", "md", "flex-1")}>Accept</button>
        <button type="button" onClick={() => decide(false)} className={btn("outline", "md", "flex-1")}>Decline</button>
      </div>
    </aside>
  );
}
