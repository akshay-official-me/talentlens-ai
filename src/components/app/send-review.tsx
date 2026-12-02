"use client";
import { useEffect, useRef, useState } from "react";
import { nameOf } from "@/components/app/parts";
import { LimitedArea } from "@/components/app/limited";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, fieldCls } from "@/components/kit/ui";
import { setOutgoing } from "@/lib/actions";
import type { LLMConfig } from "@/lib/llm";
import { allowed, MAX } from "@/lib/db";
import { confirmedOf, inputsOf, plans, type Kind } from "@/lib/outgoing";
import type { Role } from "@/lib/types";

export const REDACTION_NOTE = "Redaction is pattern-based, not exhaustive. Check the text before it is sent to an AI provider.";
const PROVIDER = { openai: "OpenAI", anthropic: "Anthropic", gemini: "Google Gemini" } as const;

/** The exact words that will leave the browser, open to editing. Nothing is sent until the send button is pressed. */
export function SendReview({ r, cids, kind, config, onSend, onCancel }: { r: Role; cids: string[]; kind: Kind; config: LLMConfig; onSend: (confirmed: string) => void; onCancel: () => void }) {
  const { s } = useWorkspace();
  const act = useAct();
  const list = plans(s, r, cids, kind);
  const [seen, setSeen] = useState(() => inputsOf(list));
  const changed = seen !== inputsOf(list);
  const canEdit = allowed(s, "edit") && !r.archived;
  const blocked = list.filter((p) => p.problem).length;
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  const H = kind === "screen" ? "h2" : "h4"; // follows the page heading, or the candidate's
  const to = PROVIDER[config.provider];
  const count = `${list.length} message${list.length === 1 ? "" : "s"}`;
  const box = `${fieldCls} font-mono text-xs leading-relaxed`;
  return (
    <section aria-label="Check before sending" data-testid="send-review" className="no-print mt-3 min-w-0 space-y-3 border-t border-border pt-3">
      <H ref={head} tabIndex={-1} className="font-display text-lg font-semibold">Check the exact text before it is sent</H>
      <p className="text-sm">Nothing has been sent. {count} will go to {to} ({config.model}) only when you press send, exactly as written below. You can edit {list.length === 1 ? "it" : "each one"}; your edits are kept in this browser.</p>
      <p className="text-sm text-amber">{REDACTION_NOTE} Delete anything that should not leave this browser.{kind === "screen" ? " A quote counts as evidence only if its words come from the resume: removing words is fine, words you add are not accepted." : ""}</p>
      <div>
        <p className="kicker mb-1">Instructions sent with {list.length === 1 ? "it" : "every message"} (fixed)</p>
        <p data-testid="outgoing-instructions" className="whitespace-pre-wrap break-words rounded-lg border border-border bg-muted p-3 font-mono text-xs">{list[0]?.system}</p>
      </div>
      {list.map((p) => {
        const name = nameOf(s.people[p.cid], r.blind);
        const save = (edit: { on: string; text: string } | undefined, done?: string) => act((x) => setOutgoing(x, r.id, p.cid, kind, edit), done, !!done);
        return (
          <div key={p.cid} className="min-w-0">
            <label className="block"><span className="kicker mb-1 block">Message for {name}</span>
              <LimitedArea aria-label={`Message for ${name}`} rows={10} readOnly={!canEdit || p.stale !== undefined} value={p.text} limit={MAX.outgoing} onValue={(t) => save(t === p.generated ? undefined : { on: p.on, text: t })} className={box} /></label>
            {p.edited && <p className="mt-1 flex flex-wrap items-center gap-2 text-xs"><span>Edited by you.</span>{canEdit && <Button variant="ghost" aria-label={`Restore the generated text for ${name}`} onClick={() => save(undefined, "Generated text restored")}>Restore the generated text</Button>}</p>}
            {p.stale !== undefined && (
              <div className="mt-2 rounded-lg border border-border p-3">
                <p role="alert" className="text-sm text-amber">The resume, job ad, requirements, blind setting or findings changed after you edited this message. Your earlier edit is not being used, and it has not been deleted. The box above shows the new text.</p>
                <label className="mt-2 block"><span className="kicker mb-1 block">Your earlier edit</span>
                  <textarea aria-label={`Your earlier edit for ${name}`} readOnly rows={6} value={p.stale} className={box} /></label>
                {canEdit && <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" aria-label={`Discard my earlier edit for ${name}`} onClick={() => save(undefined, "Earlier edit discarded")}>Discard my earlier edit</Button>
                  <Button variant="outline" aria-label={`Use my earlier edit for ${name}`} onClick={() => save({ on: p.on, text: p.stale! }, "Earlier edit put back in the box")}>Use my earlier edit instead</Button>
                </div>}
              </div>
            )}
            {p.problem && p.stale === undefined && <p role="alert" className="mt-1 text-sm text-amber">{p.problem}</p>}
            {p.warning && <p role="alert" className="mt-1 text-sm text-amber">{p.warning}</p>}
          </div>
        );
      })}
      {changed && <div role="alert" className="text-sm text-amber"><p>Something this text is built from changed while it was open. Nothing was sent. Check the text again.</p><Button variant="outline" className="mt-1" onClick={() => setSeen(inputsOf(list))}>I have checked the new text</Button></div>}
      {blocked > 0 && <p className="text-sm text-amber">{blocked} message{blocked === 1 ? " needs" : "s need"} your attention before sending.</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={changed || blocked > 0 || !list.length || !canEdit} onClick={() => onSend(confirmedOf(list))}>Send {count} to {to}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel, send nothing</Button>
      </div>
    </section>
  );
}
