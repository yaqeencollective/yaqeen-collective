"use client";
import { useEffect, useState } from "react";

/** Registers the founder-app service worker and offers a one-tap install where the browser supports it (iPhone uses Share, then Add to Home Screen). */
export function PwaRegister() {
  const [evt, setEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin/" }).catch(() => {});
    const h = (e: Event) => { e.preventDefault(); setEvt(e as Event & { prompt: () => Promise<void> }); };
    window.addEventListener("beforeinstallprompt", h); return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (!evt) return null;
  return <button onClick={async () => { await evt.prompt(); setEvt(null); }} className="press mb-4 inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-meta text-white">Install the Yaqeen app</button>;
}
