import type { Metadata } from "next";
import { EmailsApp } from "@/components/admin/emails";

export const metadata: Metadata = { title: "Emails" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Emails</h1>
      <p className="mt-4 max-w-2xl text-meta text-silver">Edit the words, photograph and button of each email, preview it on mobile and desktop, and send yourself a test. Nothing is sent to customers from this page.</p>
      <div className="mt-10 border-t border-line pt-10"><EmailsApp configured={configured} /></div>
    </>
  );
}
