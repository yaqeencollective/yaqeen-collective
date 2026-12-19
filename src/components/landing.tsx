/**
 * Shared frame for every campaign / conversion landing page (partnerships, Ramadan Reserve, gifting, waitlists,
 * referrals, future giveaways). One header pattern + one content width keeps them all on the same design system.
 */
export function Landing({ eyebrow, title, lead, aside, children }: { eyebrow?: string; title: string; lead?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="wrap top-pad pb-24">
      <header className="max-w-3xl pt-12 md:pt-20">
        {eyebrow && <p className="t-label mb-4">{eyebrow}</p>}
        <h1 className="t-hero text-white">{title}</h1>
        {lead && <p className="t-lead mt-6 max-w-xl">{lead}</p>}
      </header>
      <div className={`mt-16 border-t border-line pt-12 ${aside ? "grid gap-14 md:grid-cols-[1fr_1.6fr] md:gap-20" : "max-w-xl"}`}>
        {aside}
        <div>{children}</div>
      </div>
    </div>
  );
}
