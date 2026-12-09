import type { Metadata } from "next";
import { LabCursor } from "@/components/lab/cursor";
import { LabNav } from "@/components/lab/nav";
import "./lab.css";

/**
 * Creative A prototype lab. Isolated: own header and cursor, the storefront chrome is hidden by lab.css only while this
 * subtree is mounted, no commerce code is touched, noindex. Provisional visuals, not final art direction.
 */
export const metadata: Metadata = {
  title: "Creative lab",
  robots: { index: false, follow: false },
};

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-lab>
      <LabNav />
      <LabCursor />
      <main id="lab-main">{children}</main>
    </div>
  );
}
