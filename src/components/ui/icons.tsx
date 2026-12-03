/** One consistent 1.5px line set on a 24px grid. Everything is currentColor. */
type P = { size?: number; className?: string; strokeWidth?: number };
const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true,
});

export const IconBag = ({ size = 22, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M5 8h14l-.9 11.2a1.5 1.5 0 0 1-1.5 1.3H7.4a1.5 1.5 0 0 1-1.5-1.3L5 8Z" />
    <path d="M9 8V7a3 3 0 0 1 6 0v1" />
  </svg>
);
export const IconSearch = ({ size = 22, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="m15.6 15.6 4.4 4.4" />
  </svg>
);
export const IconMenu = ({ size = 22, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M4 9h16M4 15h16" />
  </svg>
);
export const IconClose = ({ size = 22, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const IconPlus = ({ size = 18, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconMinus = ({ size = 18, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M5 12h14" />
  </svg>
);
export const IconCheck = ({ size = 18, className, strokeWidth = 1.7 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const IconArrow = ({ size = 18, className, strokeWidth = 1.5 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M4.5 12h15M13.5 6l6 6-6 6" />
  </svg>
);
export const IconChevron = ({ size = 16, className, strokeWidth = 1.6 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);
export const IconPlay = ({ size = 16, className }: P) => (
  <svg {...base(size, className)} fill="currentColor" stroke="none">
    <path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5Z" />
  </svg>
);
export const IconPause = ({ size = 16, className }: P) => (
  <svg {...base(size, className)} fill="currentColor" stroke="none">
    <rect x="6.5" y="5" width="3.6" height="14" rx="1" />
    <rect x="13.9" y="5" width="3.6" height="14" rx="1" />
  </svg>
);

export const IconStar = ({ size = 16, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
    <path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z" />
  </svg>
);
