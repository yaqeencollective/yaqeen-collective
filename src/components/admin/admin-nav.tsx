"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** The few places used every day sit in the bar; everything else is one tap away under "More". Progressive disclosure, not eleven tabs. */
const PRIMARY = [["/admin", "Today"], ["/admin/orders", "Orders"], ["/admin/finance", "Finance"], ["/admin/growth", "Growth"], ["/admin/agents", "Agents"]] as const;
const MORE = [["/admin/insights", "Insights"], ["/admin/products", "Products"], ["/admin/inventory", "Stock"], ["/admin/media", "Photography"], ["/admin/content-library", "Content library"], ["/admin/outreach", "Sales and sourcing"], ["/admin/people", "People"], ["/admin/readiness", "Product pipeline"], ["/admin/community", "Community"], ["/admin/winter-drop", "Winter Drop"], ["/admin/emails", "Emails"], ["/admin/audience", "Audience"], ["/admin/launch", "Ramadan launch"], ["/admin/vat", "VAT"], ["/admin/settings", "Settings"]] as const;

const pill = (on: boolean) => `press inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-meta font-medium transition-colors ${on ? "bg-white text-black" : "text-silver hover:text-white"}`;

export function AdminNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const isOn = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const moreActive = MORE.find(([h]) => isOn(h));
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <nav aria-label="Founder dashboard" className="relative flex flex-wrap gap-1 border-b border-line pb-3">
      {PRIMARY.map(([href, label]) => <Link key={href} href={href} aria-current={isOn(href) ? "page" : undefined} className={pill(isOn(href))}>{label}</Link>)}
      <div ref={box} className="relative">
        <button type="button" aria-expanded={open} aria-controls="admin-more" onClick={() => setOpen(!open)} className={pill(Boolean(moreActive))}>{moreActive ? moreActive[1] : "More"}<span aria-hidden="true" className="ml-1.5 text-fine">{open ? "−" : "+"}</span></button>
        {open && (
          <ul id="admin-more" className="absolute left-0 top-full z-20 mt-2 grid min-w-48 gap-0.5 border border-line bg-obsidian p-1.5">
            {MORE.map(([href, label]) => <li key={href}><Link href={href} aria-current={isOn(href) ? "page" : undefined} onClick={() => setOpen(false)} className={`flex min-h-11 items-center rounded px-3 text-meta ${isOn(href) ? "bg-white text-black" : "text-silver hover:bg-white/10 hover:text-white"}`}>{label}</Link></li>)}
          </ul>
        )}
      </div>
    </nav>
  );
}
