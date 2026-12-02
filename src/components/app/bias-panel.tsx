"use client";
import Link from "next/link";
import { IconFlag } from "@/components/kit/icons";
import { Button, Card, linkCls } from "@/components/kit/ui";
import { findBias, type BiasFlag } from "@/lib/bias";
import type { WordRule } from "@/lib/types";

export function BiasPanel({ text, rules, onFix, disabled }: { text: string; rules: WordRule[]; onFix?: (f: BiasFlag) => void; disabled?: boolean }) {
  const flags = findBias(text, rules);
  return (
    <Card bar={flags.length ? "var(--accent)" : undefined}>
      <h2 className="flex items-center gap-2 text-xl"><IconFlag />Wording check</h2>
      <p className="mt-1 text-sm text-muted-foreground" role="status">{!text.trim() ? "Add the job ad and flagged phrases show here." : flags.length ? `${flags.length} phrase${flags.length > 1 ? "s" : ""} to look at.` : "No listed phrase found. That does not mean the ad is free of bias."}</p>
      <ul className="mt-2 space-y-2">
        {flags.map((f) => (
          <li key={`${f.ruleId}-${f.index}`} className="rounded-lg border border-border p-3 text-sm">
            <p className="break-words"><mark className="ev">{f.phrase}</mark> <span className="kicker">{f.category}</span></p>
            <p className="mt-1 break-words text-muted-foreground">{f.why}</p>
            {onFix && (f.fix
              ? <Button variant="outline" className="mt-2 max-w-full whitespace-normal text-left" disabled={disabled} aria-label={`Replace “${f.phrase}” with “${f.fix}”`} onClick={() => onFix(f)}>Replace with “{f.fix}”</Button>
              : <p className="mt-2 text-muted-foreground">No safe one-click rewrite: edit this sentence yourself.</p>)}
          </li>
        ))}
      </ul>
      <Link href="/app/language/" className={`${linkCls} mt-1 text-sm`}>Rules and team phrases</Link>
    </Card>
  );
}
