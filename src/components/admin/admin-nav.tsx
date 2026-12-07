"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Overview"], ["/admin/orders", "Orders"], ["/admin/inventory", "Stock"], ["/admin/products", "Products"], ["/admin/media", "Photography"], ["/admin/people", "People"], ["/admin/launch", "Ramadan launch"], ["/admin/insights", "Insights"], ["/admin/growth", "Growth"], ["/admin/vat", "VAT"], ["/admin/settings", "Settings"]] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Founder dashboard" className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-3">
      {LINKS.map(([href, label]) => {
        const on = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`press inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-meta font-medium transition-colors ${on ? "bg-white text-black" : "text-silver hover:text-white"}`}>{label}</Link>;
      })}
    </nav>
  );
}
