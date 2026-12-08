import type { Metadata } from "next";
import { AgentsApp } from "@/components/admin/agents";

export const metadata: Metadata = { title: "Agents" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Agents</h1>
      <div className="mt-10 border-t border-line pt-10"><AgentsApp configured={configured} /></div>
    </>
  );
}
