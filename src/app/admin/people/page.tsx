import type { Metadata } from "next";
import { PeopleApp } from "@/components/admin/people";

export const metadata: Metadata = { title: "People" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">People</h1>
      <div className="mt-10 border-t border-line pt-10"><PeopleApp configured={configured} /></div>
    </>
  );
}
