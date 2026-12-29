import Image from "next/image";
import type { ReactNode } from "react";

/** Shared pieces for the community, WhatsApp and link-in-bio pages. Warm stone tones come from the photography itself; ivory text, charcoal surfaces, gold only as a whisper. */
export const IVORY = "text-[#F3EEE3]";
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export const Icon = {
  Mail: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></svg>,
  Key: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><path d="M12 3 4 7v5c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V7l-8-4Z" /><path d="m9 12 2 2 4-4" /></svg>,
  Gift: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-4-6-3.5-5 0 .5 1.5 3 1.5 5 0Zm0 0c1.5-4 6-3.5 5 0-.5 1.5-3 1.5-5 0Z" /></svg>,
  Bell: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>,
  Moon: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /></svg>,
  Vote: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  Eye: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="2.8" /></svg>,
  Bag: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className={p.className} {...S}><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>,
  Arrow: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className={p.className} {...S}><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  WhatsApp: (p: { className?: string }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden className={p.className} fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.2 15l-.3-.18-3.1.9.9-3-.2-.32A8.1 8.1 0 0 1 12.04 3.8Zm-3.3 4.3c-.17 0-.45.06-.69.32-.24.26-.9.88-.9 2.15s.92 2.5 1.05 2.67c.13.17 1.8 2.9 4.45 3.95 2.2.87 2.65.7 3.13.65.48-.04 1.55-.63 1.77-1.24.22-.6.22-1.13.15-1.24-.06-.1-.24-.17-.5-.3-.27-.13-1.55-.76-1.8-.85-.24-.09-.42-.13-.6.13-.17.26-.68.85-.83 1.03-.15.17-.3.2-.57.07-.26-.13-1.1-.4-2.1-1.3-.77-.69-1.3-1.55-1.45-1.8-.15-.26-.02-.4.12-.53.12-.12.26-.3.4-.46.13-.15.17-.26.26-.44.09-.17.04-.33-.02-.46-.07-.13-.6-1.43-.81-1.96-.2-.5-.42-.44-.6-.45Z" /></svg>,
};

/** Authentic imagery only: the founder's concept garment photographs (labelled) and product photography. */
export const IMG = {
  hoodBlack: "/media/winter-drop/black-hood.webp", hoodGrey: "/media/winter-drop/grey-hood.webp", hoodNavy: "/media/winter-drop/navy-hood.webp",
  placketGrey: "/media/winter-drop/grey-placket.webp", cuffNavy: "/media/winter-drop/navy-cuff.webp", hemBlack: "/media/winter-drop/black-hem.webp",
  shemagh: "/media/products/8D403FBE-DD51-4E56-BBEC-3A690D5B439F.jpg", shemaghNavy: "/media/products/B63283A5-B66C-4A73-9000-E90BDB31000C.jpg", thobe: "/media/products/05DE8008-7D87-4C6E-A0E0-0DE60FCBE6DB.jpg",
};

/** Three hoods against the same warm stone wall: the signature Yaqeen image. */
export function Triptych({ className = "" }: { className?: string }) {
  return (
    <div className={`grid grid-cols-3 gap-[2px] overflow-hidden rounded-[1.25rem] ${className}`} role="img" aria-label="Three hooded garments in black, grey and navy blue against a stone wall. Concept imagery.">
      {[IMG.hoodBlack, IMG.hoodGrey, IMG.hoodNavy].map((src, i) => <div key={src} className="relative aspect-[3/5]"><Image src={src} alt="" fill sizes="(min-width:1024px) 220px, 30vw" priority={i === 1} className="object-cover" /></div>)}
    </div>
  );
}
export const ConceptNote = () => <p className="mt-3 text-[0.72rem] tracking-[0.02em] text-[#8d8a83]">Concept imagery. Final product photography to follow.</p>;

export function Tile({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="group rounded-2xl border border-white/[0.07] bg-[#0c0c0c] p-4 sm:p-5 transition-[transform,border-color] duration-300 [transition-timing-function:cubic-bezier(.2,.7,.2,1)] hover:-translate-y-0.5 hover:border-white/[0.16] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-[#C9AE78]">{icon}</span>
      <h3 className="mt-5 text-[1.05rem] font-medium tracking-[-0.01em] text-[#F3EEE3]">{title}</h3>
      <p className="mt-1.5 text-[0.88rem] leading-relaxed text-[#9c9890] sm:text-[0.95rem]">{children}</p>
    </li>
  );
}
