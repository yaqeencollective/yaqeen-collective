"use client";

import { useEffect } from "react";

/** Counts one anonymous view of /links by traffic source. No cookie, no personal data. */
export function LinksBeacon({ source }: { source: string }) {
  useEffect(() => { try { void fetch("/api/links/view", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ source }) }); } catch { /* never blocks */ } }, [source]);
  return null;
}
