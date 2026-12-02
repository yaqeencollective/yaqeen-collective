/**
 * Vector wordmark — letterforms are outlined paths (Inter Display SemiBold, wide tracking),
 * so it never depends on a webfont and scales crisply at any size. Colour = currentColor.
 */
const YAQEEN = "M563 0H823V-576L1368 -1490H1065L802 -1031C765 -967 730 -902 695 -837C660 -902 624 -967 586 -1031L317 -1490H13L563 -576Z M1967.4 0H2251.4L2373.4 -356H2951.4L3070.4 0H3361.4L2831.4 -1490H2499.4ZM2447.4 -573 2519.4 -783C2564.4 -920 2609.4 -1063 2665.4 -1251C2721.4 -1063 2765.4 -920 2809.4 -783L2879.4 -573Z M4713.9 24C4806.9 24 4893.9 8 4972.9 -23L5089.9 129H5342.9L5143.9 -124C5306.9 -257 5407.9 -473 5407.9 -744C5407.9 -1211 5112.9 -1514 4713.9 -1514C4314.9 -1514 4019.9 -1211 4019.9 -744C4019.9 -280 4314.9 24 4713.9 24ZM4607.9 -497 4814.9 -225C4782.9 -217 4748.9 -213 4713.9 -213C4469.9 -213 4285.9 -404 4285.9 -744C4285.9 -1085 4469.9 -1277 4713.9 -1277C4956.9 -1277 5140.9 -1085 5140.9 -744C5140.9 -552 5081.9 -407 4986.9 -317L4847.9 -497Z M6177.3 0H7212.3V-229H6441.3V-644H7154.3V-869H6441.3V-1261H7212.3V-1490H6177.3Z M7976.8 0H9011.8V-229H8240.8V-644H8953.8V-869H8240.8V-1261H9011.8V-1490H7976.8Z M9776.2 0H10040.2V-749C10040.2 -814 10039.2 -942 10033.2 -1108C10124.2 -947 10203.2 -815 10245.2 -748L10717.2 0H11003.2V-1490H10738.2V-678C10738.2 -619 10740.2 -495 10744.2 -383C10685.2 -489 10619.2 -603 10584.2 -659L10061.2 -1490H9776.2Z";
const COLLECTIVE = "M263.2 8.2C377.4 8.2 464.4 -62.6 481.4 -173.1H390.3C376 -108.8 328.4 -72.4 263.8 -72.4C170.7 -72.4 114.9 -144.2 114.9 -253C114.9 -362.4 171 -434.2 263.8 -434.2C328.8 -434.2 376.4 -397.5 390 -332.9H481.4C464.4 -443.7 377.4 -514.8 263.2 -514.8C123.4 -514.8 24.5 -412.1 24.5 -253C24.5 -94.9 123.4 8.2 263.2 8.2Z M1113.2 8.2C1248.8 8.2 1349.1 -94.9 1349.1 -253C1349.1 -411.7 1248.8 -514.8 1113.2 -514.8C977.5 -514.8 877.2 -411.7 877.2 -253C877.2 -95.2 977.5 8.2 1113.2 8.2ZM1113.2 -72.4C1030.2 -72.4 967.6 -137.4 967.6 -253C967.6 -368.9 1030.2 -434.2 1113.2 -434.2C1195.8 -434.2 1258.3 -368.9 1258.3 -253C1258.3 -137.4 1195.8 -72.4 1113.2 -72.4Z M1763.9 0H2088.6V-77.9H1853.7V-506.6H1763.9Z M2494.9 0H2819.6V-77.9H2584.7V-506.6H2494.9Z M3225.9 0H3577.8V-77.9H3315.7V-219H3558.1V-295.5H3315.7V-428.7H3577.8V-506.6H3225.9Z M4211.9 8.2C4326.2 8.2 4413.2 -62.6 4430.2 -173.1H4339.1C4324.8 -108.8 4277.2 -72.4 4212.6 -72.4C4119.4 -72.4 4063.7 -144.2 4063.7 -253C4063.7 -362.4 4119.8 -434.2 4212.6 -434.2C4277.5 -434.2 4325.1 -397.5 4338.7 -332.9H4430.2C4413.2 -443.7 4326.2 -514.8 4211.9 -514.8C4072.2 -514.8 3973.2 -412.1 3973.2 -253C3973.2 -94.9 4072.2 8.2 4211.9 8.2Z M4817.1 -428.7H4974.9V0H5065V-428.7H5222.1V-506.6H4817.1Z M5718.1 -506.6H5628.4V0H5718.1Z M6293.7 0H6405.6L6583.1 -506.6H6486.9L6398.5 -240.4C6385.2 -197.5 6369.6 -145.9 6350.5 -81.6C6331.1 -145.9 6315.2 -197.5 6301.6 -240.4L6210.1 -506.6H6112.9Z M6977.8 0H7329.7V-77.9H7067.6V-219H7310V-295.5H7067.6V-428.7H7329.7V-506.6H6977.8Z";

export function Logo({ className = "", lockup = false, title = "Yaqeen Collective" }: { className?: string; lockup?: boolean; title?: string }) {
  return lockup ? (
    <svg viewBox="0 -1490 11127 2740" role="img" aria-label={title} className={className} fill="currentColor">
      <path d={YAQEEN} />
      <g transform="translate(0 1000)"><path d={COLLECTIVE} /></g>
    </svg>
  ) : (
    <svg viewBox="0 -1490 11127 1490" role="img" aria-label={title} className={className} fill="currentColor">
      <path d={YAQEEN} />
    </svg>
  );
}

/** The calligraphic Yaqeen mark. A CSS mask over /brand/mark.svg, so it is vector-sharp at any size,
 *  costs no JavaScript, and takes its colour from CSS (flat champagne by default, `metal` for large use). */
export function Mark({ className = "", metal = false }: { className?: string; metal?: boolean }) {
  return <span aria-hidden="true" className={`mask-mark ${metal ? "mask-mark--metal" : ""} ${className}`} />;
}

/** The brand lockup is the calligraphic mark alone — no Latin wordmark beside it. */
export function BrandLockup({ className = "", label = "Yaqeen Collective" }: { className?: string; label?: string }) {
  return (
    <span role="img" aria-label={label} className={`inline-flex items-center ${className}`}>
      <Mark metal className="h-[46px] md:h-[56px]" />
    </span>
  );
}
