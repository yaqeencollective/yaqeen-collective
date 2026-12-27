import type { Metadata } from "next";
import { Suspense } from "react";
import { UnsubscribeClient } from "./client";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="wrap top-pad pb-24"><div className="max-w-xl pt-12 md:pt-20">
      <h1 className="t-hero text-white">Unsubscribe.</h1>
      <p className="t-lead mt-6">Press the button and we will stop emailing you. You can also ask us to delete your details at support@yaqeencollective.com.</p>
      <UnsubscribeClient token={token} />
    </div></div>
  );
}
export default function Wrapper(props: { params: Promise<{ token: string }> }) { return <Suspense><Page {...props} /></Suspense>; }
