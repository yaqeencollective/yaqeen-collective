import type { ReactNode } from "react";
import { IconPlus } from "./ui/icons";

/** Hairline disclosure list (native <details>: no JS, keyboard + screen-reader friendly). */
export function Accordion({ items }: { items: { id: string; title: string; content: ReactNode; open?: boolean }[] }) {
  return (
    <div className="border-t border-line">
      {items.map((it) => (
        <details key={it.id} open={it.open} className="disclosure group border-b border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[16px] font-medium tracking-[-0.015em] text-white [&::-webkit-details-marker]:hidden">
            {it.title}
            <IconPlus size={18} className="shrink-0 text-silver transition-transform duration-[var(--dur-ui)] ease-[var(--ease-out)] group-open:rotate-45" />
          </summary>
          <div className="pb-6">{it.content}</div>
        </details>
      ))}
    </div>
  );
}
