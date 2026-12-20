"use client";

import { useEffect } from "react";
import { forwardToAdmin } from "@/lib/admin-redirect";

/** If a founder sign-in link lands anywhere on the storefront, pass it straight to the dashboard (same site, fragment kept). Renders nothing. */
export function AuthForward() {
  useEffect(() => {
    const to = forwardToAdmin(location.pathname, location.hash, location.search);
    if (to) location.replace(to);
  }, []);
  return null;
}
