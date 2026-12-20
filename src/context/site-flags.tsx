"use client";

import { createContext, useContext } from "react";

/** Facts about what is genuinely live, computed on the server. UI claims (e.g. "Secure payment via Stripe") read these. */
export type SiteFlags = { checkoutLive: boolean; catalogueOnly?: boolean };
const Ctx = createContext<SiteFlags>({ checkoutLive: false });

export function SiteFlagsProvider({ value, children }: { value: SiteFlags; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSiteFlags = () => useContext(Ctx);
