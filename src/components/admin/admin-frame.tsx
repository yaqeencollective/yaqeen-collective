"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminGate } from "./admin-gate";
import { adminFetch } from "./api";
import { btn } from "../ui/button";

/** Every founder-dashboard screen sits in this frame: sign-in first, nothing rendered from admin data until the server has said yes. */
export function AdminScreen({ configured, children }: { configured: boolean; children: (token: string) => React.ReactNode }) {
  return (
    <AdminGate configured={configured}>
      {(token, signOut) => (
        <div>
          <div className="mb-8 flex justify-end"><button type="button" onClick={signOut} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">Sign out</button></div>
          {children(token)}
        </div>
      )}
    </AdminGate>
  );
}

export function useAdminGet<T>(token: string, url: string | null) {
  const [state, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    adminFetch<T>(token, url).then((r) => { if (live) set(r.ok ? { data: r.data as T, loading: false } : { error: r.data.error ?? "Could not load.", loading: false }); });
    return () => { live = false; };
  }, [token, url, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...state, reload };
}

/** Loading, error and empty states in one place so every screen answers the same way. */
export function Async({ loading, error, children, retry }: { loading: boolean; error?: string; children: React.ReactNode; retry?: () => void }) {
  if (error) return <div role="alert" className="max-w-xl"><p className="text-row text-white">{error}</p>{retry && <button type="button" onClick={retry} className={btn("outline", "sm", "mt-4")}>Try again</button>}</div>;
  if (loading) return <p role="status" className="text-meta text-silver">Loading…</p>;
  return <>{children}</>;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="border-t border-line py-8 text-meta text-ash">{children}</p>;
export const dateShort = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");
export const dateTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–");
