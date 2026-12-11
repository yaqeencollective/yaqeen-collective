import type { Metadata } from "next";
import { AcquisitionApp } from "@/components/admin/acquisition";

export const metadata: Metadata = { title: "Customer acquisition" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Customer acquisition</h1>
      <div className="mt-10 border-t border-line pt-10"><AcquisitionApp configured={configured} /></div>
    </>
  );
}
