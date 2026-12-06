"use client";

import type { BagBundle } from "@/lib/gifts/bag";
import { useCallback, useSyncExternalStore, type Dispatch } from "react";

/**
 * Bag state: a tiny external store (reducer + localStorage) read with
 * useSyncExternalStore. Server render and first client render both use the empty
 * snapshot, so hydration can never mismatch — even inside lazily-hydrated
 * Suspense boundaries — then the saved bag appears right after hydration.
 */

export type BagItem = {
  variantId: string;
  productHandle: string;
  productTitle: string;
  variantTitle?: string;
  price: { amount: string; currencyCode: string };
  image?: { url: string; alt: string };
  quantity: number;
  /** A configured gift box: one line whose price is the server-evaluated box total. Re-validated at checkout. */
  bundle?: BagBundle;
};

/** `lastAdded` lets the bag acknowledge the piece that was just added (highlight + badge); `n` changes on every ADD. */
type BagState = { items: BagItem[]; isOpen: boolean; lastAdded?: { id: string; n: number } };

export type BagAction =
  | { type: "HYDRATE"; items: BagItem[] }
  | { type: "ADD"; item: Omit<BagItem, "quantity"> & { quantity?: number } }
  | { type: "REMOVE"; variantId: string }
  | { type: "UPDATE_QTY"; variantId: string; quantity: number }
  | { type: "CLEAR" }
  | { type: "OPEN" }
  | { type: "CLOSE" }
  | { type: "TOGGLE" };

const MAX_QTY = 10;

export function bagReducer(state: BagState, action: BagAction): BagState {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, items: action.items }; // never opens the drawer
    case "ADD": {
      const qty = action.item.quantity ?? 1;
      const idx = state.items.findIndex((i) => i.variantId === action.item.variantId);
      const items =
        idx >= 0
          ? state.items.map((it, i) => (i === idx ? { ...it, quantity: Math.min(MAX_QTY, it.quantity + qty) } : it))
          : [...state.items, { ...action.item, quantity: Math.min(MAX_QTY, qty) }];
      return { items, isOpen: true, lastAdded: { id: action.item.variantId, n: (state.lastAdded?.n ?? 0) + 1 } };
    }
    case "REMOVE":
      return { ...state, items: state.items.filter((i) => i.variantId !== action.variantId) };
    case "UPDATE_QTY":
      if (action.quantity <= 0) return { ...state, items: state.items.filter((i) => i.variantId !== action.variantId) };
      return {
        ...state,
        items: state.items.map((i) => (i.variantId === action.variantId ? { ...i, quantity: Math.min(MAX_QTY, action.quantity) } : i)),
      };
    case "CLEAR":
      return { ...state, items: [] };
    case "OPEN":
      return { ...state, isOpen: true };
    case "CLOSE":
      return { ...state, isOpen: false, lastAdded: undefined };
    case "TOGGLE":
      return { ...state, isOpen: !state.isOpen };
    default:
      return state;
  }
}

const STORAGE_KEY = "yaqeen-bag-v2";
const SERVER_STATE: BagState = { items: [], isOpen: false };

function load(): BagItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.variantId === "string" && Number(i.quantity) > 0) : [];
  } catch {
    return [];
  }
}

let current: BagState = typeof window === "undefined" ? SERVER_STATE : { items: load(), isOpen: false };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function dispatch(action: BagAction) {
  const next = bagReducer(current, action);
  if (next === current) return;
  const itemsChanged = next.items !== current.items;
  current = next;
  if (itemsChanged) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current.items));
    } catch {}
  }
  emit();
}

if (typeof window !== "undefined") {
  // keep multiple tabs in sync
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      current = { ...current, items: load() };
      emit();
    }
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function BagProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useBag(): { state: BagState; dispatch: Dispatch<BagAction> } {
  const state = useSyncExternalStore(
    subscribe,
    useCallback(() => current, []),
    () => SERVER_STATE,
  );
  return { state, dispatch };
}
