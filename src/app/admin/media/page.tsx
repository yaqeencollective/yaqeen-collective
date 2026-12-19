import type { Metadata } from "next";
import { MediaApp } from "@/components/admin/media";

export const metadata: Metadata = { title: "Photography" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Photography</h1>
      <div className="mt-10 border-t border-line pt-10"><MediaApp configured={configured} /></div>
    </>
  );
}
