"use client";

import { notFound } from "next/navigation";
import { PopupCard } from "@/components/welcome-popup";
import { DEFAULT_POPUP } from "@/lib/popup";

/** Development-only harness for checking the pop-up design in a browser. Does not exist in production. */
export default function DevPopup() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="yq-pop-root fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/70" />
      <div className="yq-pop-sheet relative w-full sm:max-w-[27rem]"><PopupCard cfg={DEFAULT_POPUP} onClose={() => {}} /></div>
    </div>
  );
}
