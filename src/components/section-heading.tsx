import Link from "next/link";

interface SectionHeadingProps {
  kicker?: string;
  heading: string;
  cta?: { label: string; href: string };
}

export function SectionHeading({ kicker, heading, cta }: SectionHeadingProps) {
  return (
    <div className="mb-10 flex items-end justify-between">
      <div>
        {kicker && (
          <p className="mb-1.5 text-xs uppercase tracking-widest text-stone">{kicker}</p>
        )}
        <h2 className="font-serif text-3xl sm:text-4xl">{heading}</h2>
      </div>
      {cta && (
        <Link
          href={cta.href}
          className="text-sm text-stone underline underline-offset-4 transition-colors hover:text-charcoal"
        >
          {cta.label}
        </Link>
      )}
    </div>
  );
}
