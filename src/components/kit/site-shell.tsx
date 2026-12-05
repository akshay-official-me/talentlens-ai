import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";
import { IconGithub, Logo } from "./icons";

export function SiteShell({ name, tagline, repo, children }: { name: string; tagline: string; repo: string; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <p className="whitespace-nowrap font-display text-lg font-semibold leading-none tracking-tight">{name}</p>
              <p className="mt-1 hidden text-xs text-muted-foreground sm:block">{tagline}</p>
            </div>
          </div>
          <nav aria-label="Site" className="flex items-center gap-2">
            <a href={repo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm hover:bg-muted"><IconGithub width={18} height={18} /> <span className="sr-only sm:not-sr-only">Source</span><span className="sr-only"> on GitHub (opens in a new tab)</span></a>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-12">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Demo project by Akshay Kumar, AI engineer, available for freelance agentic-AI work. Open source (MIT). All sample data is fictional and synthetic.
      </footer>
    </>
  );
}
