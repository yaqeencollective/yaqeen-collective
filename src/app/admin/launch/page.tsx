import type { Metadata } from "next";
import { LaunchApp } from "@/components/admin/launch-app";

export const metadata: Metadata = { title: "Ramadan Launch", robots: { index: false, follow: false } };

export default function LaunchAdminPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Ramadan Launch</h1>
      <div className="mt-10 border-t border-line pt-10"><LaunchApp configured={configured} /></div>
    </>
  );
}
