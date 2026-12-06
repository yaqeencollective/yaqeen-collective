import type { Metadata } from "next";
import { LaunchApp } from "@/components/admin/launch-app";

export const metadata: Metadata = { title: "Ramadan Launch", robots: { index: false, follow: false } };

export default function LaunchAdminPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <div className="wrap top-pad pb-24">
      <header className="pt-10 md:pt-14"><p className="t-label mb-3">Admin</p><h1 className="t-display text-white">Ramadan Launch</h1></header>
      <div className="mt-10 border-t border-line pt-10"><LaunchApp configured={configured} /></div>
    </div>
  );
}
