import Link from "next/link";
import type { SignupView } from "@/lib/signup";
import { NewsletterForm } from "./newsletter-form";
import { Reveal } from "./ui/reveal";
import { ScrollWords } from "./ui/words";

/** Community sign-up band (homepage section + /community landing). Copy comes from config.newsletter via resolveSignup(). */
export function CommunityBlock({ view, source, as: H = "h2" }: { view: SignupView; source: "home" | "landing" | "footer"; as?: "h1" | "h2" }) {
  return (
    <section id="community" className="border-t border-line">
      <div className="wrap grid gap-10 py-[var(--space-section)] md:grid-cols-2 md:items-center md:gap-16">
        <Reveal>
          {view.offer && <p className="t-label mb-4 !text-white">{view.offer}</p>}
          <H className="t-display max-w-[14ch] text-white"><ScrollWords text={view.headline} /></H>
          <p className="t-lead mt-5 max-w-lg">{view.body}</p>
          {view.benefits.length > 0 && <ul className="mt-8 grid max-w-lg gap-3 text-ui text-silver">{view.benefits.map((b) => <li key={b} className="flex gap-3 border-t border-line pt-3"><span aria-hidden className="text-gold">·</span><span>{b}</span></li>)}</ul>}
        </Reveal>
        <Reveal>
          <NewsletterForm config={view} source={source} />
          <p className="t-small mt-6 !text-ash">
            No spam, unsubscribe any time. See our <Link href="/pages/shipping" className="underline underline-offset-4">delivery</Link> and{" "}
            <Link href="/pages/returns" className="underline underline-offset-4">returns</Link> information.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
