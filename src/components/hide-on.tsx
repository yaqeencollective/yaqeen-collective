"use client";

import { usePathname } from "next/navigation";

/** Renders children except on the given exact paths (e.g. where a full sign-up section already exists). */
export function HideOn({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  const path = usePathname();
  return paths.includes(path) ? null : <>{children}</>;
}
