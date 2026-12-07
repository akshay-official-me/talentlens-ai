import type { Metadata } from "next";
import { Archivo, Chivo_Mono } from "next/font/google";
import { ThemeKeeper, themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

const sans = Archivo({ variable: "--font-sans-src", subsets: ["latin"], axes: ["wdth"] });
const mono = Chivo_Mono({ variable: "--font-mono-src", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TalentLens AI: explainable, bias-aware resume screening",
  description: "Demo project: screen sample resumes against a job description with evidence-quoted fit scores, blind mode, bias checks and a human decision on every candidate.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "TalentLens AI", description: "Explainable, bias-aware resume screening where a human makes every decision. Demo project by Akshay Kumar.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Keep this in <body>: a hand-written <head> can make React hydrate <body> from inside <head> on some loads. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <ThemeKeeper />
        {children}
      </body>
    </html>
  );
}
