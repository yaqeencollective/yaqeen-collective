import type { Metadata } from "next";
import { getConfig } from "@/lib/content";
import { resolveSignup } from "@/lib/signup";
import { issuanceReady } from "@/lib/welcome-code";
import { CommunityBlock } from "@/components/community-block";
import { Mark } from "@/components/logo";

export const metadata: Metadata = {
  title: "The Yaqeen List",
  description: "Be first to discover new collections, restocks and Ramadan and Eid releases from Yaqeen Collective.",
  alternates: { canonical: "/community" },
};

/** Standalone landing page (ads, QR codes, social bios). Same form + consent as everywhere else. */
export default async function CommunityPage() {
  const { newsletter } = await getConfig();
  const view = resolveSignup(newsletter, issuanceReady());
  return (
    <div className="top-pad">
      <div className="wrap flex justify-center pt-10"><Mark metal className="h-[clamp(5rem,12vw,7rem)]" /></div>
      <CommunityBlock view={view} source="landing" as="h1" />
    </div>
  );
}
