"use client";

import { usePathname } from "next/navigation";

/** Renders children except on the given exact paths (e.g. where a full sign-up section already exists). */
export function HideOn({ paths, prefixes = [], children }: { paths: string[]; prefixes?: string[]; children: React.ReactNode }) {
  const path = usePathname();
  return paths.includes(path) || prefixes.some((p) => path.startsWith(p)) ? null : <>{children}</>;
}
