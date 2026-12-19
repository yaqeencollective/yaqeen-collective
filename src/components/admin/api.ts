import type { LaunchItem, LaunchSettings, WaitEntry } from "@/lib/launch";
import type { GiftConfig } from "@/lib/gifts/types";

export type AdminEntry = WaitEntry & { id: string; productTitle?: string | null; source?: string; createdAt?: string };
export type AdminProduct = { handle: string; title: string; type: string; lifecycle: string; purchasable: boolean; preorderEnabled: boolean; lowStockThreshold: number; tracked: boolean; stock: number; variants: number; preview: boolean; provisional: boolean };
export type LaunchData = { entries: AdminEntry[]; items: LaunchItem[]; settings: LaunchSettings | null; vatRegistered?: boolean; products: AdminProduct[]; gifts: GiftConfig };

export async function adminFetch<T = unknown>(token: string, url: string, init: { method?: string; body?: unknown } = {}): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const res = await fetch(url, { method: init.method ?? "GET", headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) }, body: init.body ? JSON.stringify(init.body) : undefined, cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { ok: res.ok, status: res.status, data };
}
