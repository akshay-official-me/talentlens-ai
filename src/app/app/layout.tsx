import type { Metadata } from "next";
import { AppShell } from "@/components/app/shell";
import { AISettingsProvider } from "@/lib/ai-settings";

export const metadata: Metadata = { title: "Workspace · TalentLens AI" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AISettingsProvider><AppShell>{children}</AppShell></AISettingsProvider>;
}
