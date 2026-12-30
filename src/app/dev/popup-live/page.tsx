"use client";

import { notFound } from "next/navigation";
import { WelcomePopup } from "@/components/welcome-popup";
import { DEFAULT_POPUP } from "@/lib/popup";

/** Development-only harness: the real pop-up behaviour (timing, dismissal memory) with a short delay. Does not exist in production. */
export default function DevPopupLive() {
  if (process.env.NODE_ENV === "production") notFound();
  return <div style={{ height: "300vh" }} className="p-8 text-white"><p>Scroll or wait.</p><WelcomePopup config={{ ...DEFAULT_POPUP, status: "live", delaySeconds: 1, scrollPercent: 0 }} /></div>;
}
