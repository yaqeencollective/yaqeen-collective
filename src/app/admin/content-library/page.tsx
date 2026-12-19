import type { Metadata } from "next";
import { ContentLibraryApp } from "@/components/admin/content-library";

export const metadata: Metadata = { title: "Content library" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Content library</h1>
      <div className="mt-10 border-t border-line pt-10"><ContentLibraryApp configured={configured} /></div>
    </>
  );
}
