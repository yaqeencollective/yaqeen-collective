import type { Metadata } from "next";
import { SettingsApp } from "@/components/admin/settings";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Settings</h1>
      <div className="mt-10 border-t border-line pt-10"><SettingsApp configured={configured} /></div>
    </>
  );
}
