"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { IconClose } from "./ui/icons";

/** Size guide, one tap from the size selector (Radix Dialog: focus trap, Esc, scroll lock). */
export function SizeGuide({ rows, product }: { rows: { height: string; size: string }[]; product: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="press -my-3 inline-flex min-h-11 items-center text-[13px] text-silver underline underline-offset-4 transition-colors hover:text-white">Size guide</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dlg-overlay fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="dlg-sheet fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[var(--radius-sheet)] border-t border-line bg-[#0a0a0a] px-6 pb-8 pt-5 safe-bottom md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[420px] md:rounded-none md:border-l md:border-t-0"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="t-sub">Size guide</Dialog.Title>
            <Dialog.Close aria-label="Close size guide" className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"><IconClose size={20} /></Dialog.Close>
          </div>
          <p className="t-small mt-1">{product}: find your size by height.</p>
          <div className="mt-6 border-t border-line">
            <div className="flex justify-between border-b border-line py-3 text-[12px] text-ash"><span>Your height</span><span>Size</span></div>
            {rows.map((r) => (
              <div key={r.size} className="flex justify-between border-b border-line py-3.5 text-[15px] last:border-0">
                <span className="text-silver">{r.height}</span>
                <span className="font-medium text-white">{r.size}</span>
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
