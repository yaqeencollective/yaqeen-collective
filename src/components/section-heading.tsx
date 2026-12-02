import Link from "next/link";

interface SectionHeadingProps {
  kicker?: string;
  heading: string;
  cta?: { label: string; href: string };
}

export function SectionHeading({ kicker, heading, cta }: SectionHeadingProps) {
  return (
    <div className="mb-10 flex items-end justify-between gap-4">
      <div>
        {kicker && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">{kicker}</p>
        )}
        <h2 className="text-3xl font-bold tracking-tight text-zinc-900">{heading}</h2>
      </div>
      {cta && (
        <Link
          href={cta.href}
          className="shrink-0 text-sm font-medium text-zinc-500 transition-colors hover:text-gold"
        >
          {cta.label}
        </Link>
      )}
    </div>
  );
}
