import type { SVGProps } from "react";
// Custom 20px icons on a 20 grid: 1.75 stroke, round caps. Decorative by default.
const base = (p: SVGProps<SVGSVGElement>) => ({ width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false, ...p });
export const IconSun = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="10" cy="10" r="3.3" /><path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" /></svg>;
export const IconMoon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M16.4 11.8A6.8 6.8 0 018.2 3.6a6.8 6.8 0 108.2 8.2z" /></svg>;
export const IconClose = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 5l10 10M15 5L5 15" /></svg>;
export const IconLock = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="4.5" y="9" width="11" height="8" rx="2" /><path d="M7 9V6.8a3 3 0 016 0V9" /></svg>;
export const IconRepo = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 3.5h9.5a1 1 0 011 1v11a1 1 0 01-1 1H5a1.5 1.5 0 01-1.5-1.5v-10A1.5 1.5 0 015 3.5z" /><path d="M7 3.5v13M9.5 7h3.5" /></svg>;
export const IconUpload = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 13V4M6.5 7.5L10 4l3.5 3.5M4 13.5v2a1 1 0 001 1h10a1 1 0 001-1v-2" /></svg>;
export const IconDownload = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 4v9M6.5 9.5L10 13l3.5-3.5M4 15.5h12" /></svg>;
export const IconCopy = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="7" y="7" width="9" height="9" rx="2" /><path d="M13 7V5a1.5 1.5 0 00-1.5-1.5H5A1.5 1.5 0 003.5 5v6.5A1.5 1.5 0 005 13h2" /></svg>;
export const IconCheck = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4.5 10.5l3.6 3.6 7.4-8" /></svg>;
export const IconFlag = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 17V3.5M5 4.5h8.5l-1.7 3 1.7 3H5" /></svg>;
export const IconMail = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="3" y="4.5" width="14" height="11" rx="2" /><path d="M3.5 6l6.5 5 6.5-5" /></svg>;
export const IconPlay = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M7 4.5v11l8.5-5.5z" /></svg>;
export const IconTrash = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6" /></svg>;
export const IconGithub = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="5.5" cy="5" r="2" /><circle cx="5.5" cy="15" r="2" /><circle cx="14.5" cy="7" r="2" /><path d="M5.5 7v6M14.5 9c0 3-4.5 2.5-8 4" /></svg>;
export const IconPrint = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M6 7V3.5h8V7M6 14H3.5V7h13v7H14M6 11.5h8v5H6z" /></svg>;
export const IconQuote = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 5.5h12M4 10h8M4 14.5h12" /></svg>;

const PATHS: Record<string, string> = {
  roles: "M7 5V3.500h6V5M3.500 6h13v10.500h-13zM3.500 10.500h13",
  talent: "M9 9a3 3 0 100-6 3 3 0 000 6zM3 17c.500-3.500 3-5.500 6-5.500M14 11a3 3 0 100 6 3 3 0 000-6zM16.200 16.200L18 18",
  language: "M3.500 4.500h13v9h-7l-4 3.500v-3.500h-2zM7 8h6M7 10.800h4",
  home: "M3.5 9L10 3.5 16.5 9v7.5h-4.5v-4h-4v4H3.5z",
  queue: "M4 3v14M7.500 5.500h9M7.500 10h9M7.500 14.500h6",
  sign: "M10 3l6 2.5v4.5c0 3.5-2.5 6-6 7-3.5-1-6-3.500-6-7V5.500zM7.200 10l2 2 3.600-4",
  chart: "M4 16.5V10M10 16.5V4M16 16.500v-9",
  log: "M10 5.500V10l3 2M10 3a7 7 0 100 14 7 7 0 000-14z",
  team: "M7.500 9.500a3 3 0 100-6 3 3 0 000 6zM2.500 16.500c.500-3 2.500-4.500 5-4.500s4.500 1.500 5 4.500M13 4a2.800 2.800 0 010 5.400M14.500 12.200c1.700.500 2.700 2 3 4.300",
  plug: "M7 3v4M13 3v4M5 7h10v2.500a5 5 0 01-10 0zM10 14.500V17",
  card: "M3 5h14v10H3zM3 8.500h14M6 12h3",
  gear: "M10 7a3 3 0 100 6 3 3 0 000-6zM10 2.500v2M10 15.500v2M2.500 10h2M15.500 10h2M4.700 4.700l1.400 1.400M13.900 13.900l1.400 1.400M15.300 4.700l-1.400 1.400M6.100 13.900l-1.400 1.400",
  plus: "M10 4v12M4 10h12",
  search: "M9 3.500a5.500 5.500 0 100 11 5.500 5.500 0 000-11zM13.200 13.200L17 17",
  menu: "M3 5.500h14M3 10h14M3 14.500h14",
  bell: "M5.500 14V9a4.500 4.500 0 019 0v5l1.500 1.500H4zM8.500 17.500h3",
  star: "M10 3l2.100 4.400 4.900.600-3.600 3.400.900 4.800L10 13.800l-4.300 2.400.900-4.800L3 8l4.900-.600z",
  archive: "M3.500 4.500h13v3h-13zM5 7.500v8.500h10V7.500M8 10.500h4",
  chevron: "M8 5l5 5-5 5",
  share: "M8 6.500H5v10h10v-3M11 3.500h5.500V9M16.500 3.500L9.500 10.500",
  out: "M8 4H4v12h4M12 6.500L15.500 10 12 13.500M15.500 10H8",
};
export function Icon({ name, size = 20, filled, ...p }: SVGProps<SVGSVGElement> & { name: string; size?: number; filled?: boolean }) {
  return <svg {...base({ width: size, height: size, ...p })} fill={filled ? "currentColor" : "none"}><path d={PATHS[name] ?? ""} /></svg>;
}

export const IconEyeOff = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M3 3l14 14M8.500 4.600A8 8 0 0110 4.500c4 0 6.800 3.500 7.500 5.500-.3 1-1.1 2.3-2.4 3.400M5.2 6.100C3.700 7.300 2.800 8.900 2.500 10c.7 2 3.500 5.500 7.500 5.500 1.100 0 2.100-.3 3-.7M8.300 8.300a2.4 2.4 0 003.4 3.4" /></svg>;
export const IconScale = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 3.500v13M6 16.500h8M3.500 6h13M5.500 6L3 11.500a2.700 2.700 0 005 0zM14.500 6L12 11.500a2.700 2.700 0 005 0z" /></svg>;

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
