/** A small arc that turns quickly (a fast spinner makes waiting feel shorter), plus a label swap that crossfades with 2px blur. */
export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="animate-spin-fast">
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

export function BusyLabel({ busy, idle, working }: { busy: boolean; idle: React.ReactNode; working: string }) {
  return (
    <span key={busy ? "busy" : "idle"} className="animate-swap inline-flex items-center gap-2">
      {busy && <Spinner />}
      {busy ? working : idle}
    </span>
  );
}
