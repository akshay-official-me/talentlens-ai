import type { SVGProps } from "react";
const base = (p: SVGProps<SVGSVGElement>) => ({ width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false, ...p });
export const IconLock = (p: SVGProps<SVGSVGElement>) => (<svg {...base({ width: 14, height: 14, ...p })}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 118 0v3" /></svg>);
export const IconSun = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></svg>);
export const IconMoon = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" /></svg>);
export const IconGithub = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M9 19c-4 1.2-4-2-6-2.5M15 21v-3.2c0-1 .1-1.5-.5-2.3 2.8-.3 5.5-1.4 5.5-6a4.7 4.7 0 00-1.3-3.3 4.4 4.4 0 00-.1-3.3s-1-.3-3.4 1.3a11.6 11.6 0 00-6.2 0C6.6 2.8 5.6 3.1 5.6 3.1a4.4 4.4 0 00-.1 3.3A4.7 4.7 0 004.2 9.7c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2.3V21" /></svg>);

export const IconEyeOff = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M3 3l18 18M10.6 5.2A9.6 9.6 0 0112 5c5 0 8.5 4.5 9.5 7a13 13 0 01-3 4.2M6.3 6.8C4.2 8.3 2.8 10.4 2.5 12c1 2.5 4.5 7 9.5 7 1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 004.2 4.2" /></svg>);
export const IconScale = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M12 4v16M7 20h10M4 7h16M6 7l-3 7a3.5 3.5 0 006 0L6 7zM18 7l-3 7a3.5 3.5 0 006 0l-3-7z" /></svg>);
export const IconClock = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
export const IconFlag = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>);
export const IconDownload = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>);

/** Brand mark: a lens over a resume line, with one bar redacted. */
export const Logo = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
    <rect width="32" height="32" rx="8" fill="var(--primary)" />
    <path d="M7 11h10M7 16h6M7 21h8" stroke="var(--primary-foreground)" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    <rect x="7" y="9.2" width="5" height="3.6" rx="1.2" fill="var(--primary-foreground)" />
    <circle cx="20.5" cy="17.5" r="5.2" fill="none" stroke="var(--accent)" strokeWidth="2.4" />
    <path d="M24.4 21.4l3 3" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
