"use client";

import { useState } from "react";
import Link from "next/link";
import site from "../../data/site.json";

function BagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6.5 8.5V7a3.5 3.5 0 017 0v1.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <rect
        x="3"
        y="8.5"
        width="14"
        height="9"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Announcement bar — gold bg, black text */}
      <div className="bg-gold py-3 text-center text-xs font-medium tracking-widest uppercase text-ink">
        Free UK delivery on orders over £{site.shipping.freeThresholdGBP}
      </div>

      <header className="sticky top-0 z-40 bg-ivory/96 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center px-6 py-5 lg:px-10">
          {/* Logo */}
          <Link
            href="/"
            className="font-serif text-2xl font-semibold tracking-tight"
            onClick={() => setOpen(false)}
          >
            Yaqeen Collective
          </Link>

          {/* Desktop nav — centered */}
          <nav aria-label="Main" className="hidden flex-1 justify-center md:flex">
            <ul className="flex gap-10 text-sm font-light tracking-wide">
              {site.navigation.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-charcoal/70 transition-colors duration-150 hover:text-gold"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-6">
            <Link
              href="/cart"
              aria-label="Your bag"
              className="transition-colors duration-150 hover:text-gold"
            >
              <BagIcon />
            </Link>
            <button
              className="relative h-5 w-6 shrink-0 md:hidden"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"}
            >
              <span
                className={`absolute left-0 top-0.5 h-px w-full bg-charcoal transition-all duration-200 origin-center ${open ? "translate-y-2 rotate-45" : ""}`}
              />
              <span
                className={`absolute left-0 top-2 h-px w-full bg-charcoal transition-opacity duration-200 ${open ? "opacity-0" : ""}`}
              />
              <span
                className={`absolute left-0 top-3.5 h-px w-full bg-charcoal transition-all duration-200 origin-center ${open ? "-translate-y-1.5 -rotate-45" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {open && (
          <nav
            aria-label="Mobile navigation"
            className="bg-ivory md:hidden"
          >
            <ul className="divide-y divide-sand/30 px-6">
              {site.navigation.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block py-4 text-sm font-light tracking-wide hover:text-gold transition-colors"
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
    </>
  );
}
