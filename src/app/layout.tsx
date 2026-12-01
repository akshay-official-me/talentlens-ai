import type { Metadata } from "next";
import { Public_Sans, JetBrains_Mono, Bricolage_Grotesque } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

const sans = Public_Sans({ variable: "--font-sans-src", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono-src", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display-src", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TalentLens AI: explainable, bias-aware resume screening",
  description: "Demo project: screen sample resumes against a job description with evidence-quoted fit scores, blind mode, bias checks and a human decision on every candidate.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "TalentLens AI", description: "Explainable, bias-aware resume screening where a human makes every decision. Demo project by Akshay Kumar.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
            <body className={`${sans.variable} ${mono.variable} ${display.variable} flex min-h-full flex-col`}><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /><AISettingsProvider>{children}</AISettingsProvider></body>
    </html>
  );
}
