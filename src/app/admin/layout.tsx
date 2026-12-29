import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";
import { PwaRegister } from "@/components/admin/pwa-register";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Dashboard" }, robots: { index: false, follow: false }, manifest: "/admin/manifest.webmanifest", icons: { apple: "/pwa/apple-touch-icon.png" }, appleWebApp: { capable: true, title: "Yaqeen", statusBarStyle: "black-translucent" } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap top-pad pb-24">
      <header className="pt-10 md:pt-14"><p className="t-label mb-3">Founder dashboard</p><PwaRegister /></header>
      <AdminNav />
      <div className="mt-10">{children}</div>
    </div>
  );
}
