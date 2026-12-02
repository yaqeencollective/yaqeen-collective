export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col leading-none ${className}`}>
      <span className="text-[15px] font-semibold uppercase tracking-[0.34em] text-snow">Yaqeen</span>
      <span className="mt-[5px] text-[7px] font-medium uppercase tracking-[0.62em] text-gold">Collective</span>
    </span>
  );
}
