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

export const IconBag = ({ size = 22, className, strokeWidth = 1.7 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M5.5 8.5h13l-1 11.2a1.5 1.5 0 0 1-1.5 1.3H8a1.5 1.5 0 0 1-1.5-1.3l-1-11.2Z" />
    <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
  </svg>
);
export const IconHome = ({ size = 22, className, strokeWidth = 1.7 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1v-8.5Z" />
  </svg>
);
export const IconShop = ({ size = 22, className, strokeWidth = 1.7 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
  </svg>
);
export const IconStar = ({ size = 22, className, strokeWidth = 1.7 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}>
    <path d="M12 3.5 14.4 9l5.9.5-4.5 3.9 1.4 5.8L12 16.2 6.8 19.2l1.4-5.8L3.7 9.5 9.6 9 12 3.5Z" />
  </svg>
);
export const IconPlus = ({ size = 18, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconMinus = ({ size = 18, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M5 12h14" /></svg>
);
export const IconClose = ({ size = 18, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconCheck = ({ size = 18, className, strokeWidth = 2.2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
export const IconArrow = ({ size = 18, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const IconArrowUpRight = ({ size = 18, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M7 17 17 7M8 7h9v9" /></svg>
);
export const IconBack = ({ size = 20, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M15 5l-7 7 7 7" /></svg>
);
export const IconChevron = ({ size = 16, className, strokeWidth = 2 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="m9 6 6 6-6 6" /></svg>
);
export const IconMenu = ({ size = 20, className, strokeWidth = 1.9 }: P) => (
  <svg {...base(size, className)} strokeWidth={strokeWidth}><path d="M4 8h16M4 16h16" /></svg>
);
