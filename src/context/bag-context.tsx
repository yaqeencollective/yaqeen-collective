"use client";

import { createContext, useContext, useReducer, useEffect } from "react";

export type BagItem = {
  variantId: string;
  productHandle: string;
  productTitle: string;
  variantTitle?: string;
  price: { amount: string; currencyCode: string };
  image?: { url: string; alt: string };
  quantity: number;
};

type BagState = {
  items: BagItem[];
  isOpen: boolean;
};

export type BagAction =
  | { type: "HYDRATE"; items: BagItem[] }
  | { type: "ADD"; item: Omit<BagItem, "quantity"> & { quantity?: number } }
  | { type: "REMOVE"; variantId: string }
  | { type: "UPDATE_QTY"; variantId: string; quantity: number }
  | { type: "CLEAR" }
  | { type: "OPEN" }
  | { type: "CLOSE" }
  | { type: "TOGGLE" };

function bagReducer(state: BagState, action: BagAction): BagState {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, items: action.items };
    case "ADD": {
      const qty = action.item.quantity ?? 1;
      const idx = state.items.findIndex((i) => i.variantId === action.item.variantId);
      if (idx >= 0) {
        return {
          ...state,
          isOpen: true,
          items: state.items.map((item, i) =>
            i === idx ? { ...item, quantity: item.quantity + qty } : item,
          ),
        };
      }
      return {
        ...state,
        isOpen: true,
        items: [...state.items, { ...action.item, quantity: qty }],
      };
    }
    case "REMOVE":
      return { ...state, items: state.items.filter((i) => i.variantId !== action.variantId) };
    case "UPDATE_QTY":
      if (action.quantity <= 0) {
        return { ...state, items: state.items.filter((i) => i.variantId !== action.variantId) };
      }
      return {
        ...state,
        items: state.items.map((i) =>
          i.variantId === action.variantId ? { ...i, quantity: action.quantity } : i,
        ),
      };
    case "CLEAR":
      return { ...state, items: [] };
    case "OPEN":
      return { ...state, isOpen: true };
    case "CLOSE":
      return { ...state, isOpen: false };
    case "TOGGLE":
      return { ...state, isOpen: !state.isOpen };
    default:
      return state;
  }
}

type BagContextValue = { state: BagState; dispatch: React.Dispatch<BagAction> };
const BagContext = createContext<BagContextValue | null>(null);
const STORAGE_KEY = "yaqeen-bag-v2";

export function BagProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(bagReducer, { items: [], isOpen: false });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const items = JSON.parse(saved) as BagItem[];
        if (Array.isArray(items) && items.length > 0) {
          dispatch({ type: "HYDRATE", items });
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
    } catch {}
  }, [state.items]);

  return <BagContext.Provider value={{ state, dispatch }}>{children}</BagContext.Provider>;
}

export function useBag() {
  const ctx = useContext(BagContext);
  if (!ctx) throw new Error("useBag must be used inside BagProvider");
  return ctx;
}
