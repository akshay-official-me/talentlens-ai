"use client";
import { useState } from "react";
import { BiasPanel } from "@/components/app/bias-panel";
import { LimitedArea, LimitedInput } from "@/components/app/limited";
import { RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Confirm, Empty, Field, fieldCls, Note, PageHeader } from "@/components/kit/ui";
import { addRule, removeRule, updateRule } from "@/lib/actions";
import { RULES } from "@/lib/bias";
import { allowed, MAX } from "@/lib/db";
import type { WordRule } from "@/lib/types";
import { useStored } from "@/lib/use-stored";

const FIELDS = [["phrase", "Word or phrase", MAX.phrase], ["category", "Category", MAX.category], ["why", "Why it is flagged", MAX.prose], ["fix", "Suggested replacement (blank removes it)", MAX.fix]] as const;
export default function Language() {
  const { s } = useWorkspace();
  const act = useAct();
  const can = allowed(s, "rules");
  const [form, set, clear] = useStored("rule", { phrase: "", category: "", why: "", fix: "" });
  const [trial, setTrial] = useStored("trial", { text: "We need a young, energetic rockstar who is a native English speaker." });
  const [removing, setRemoving] = useState<WordRule | null>(null);
  return (
    <>
      <PageHeader title="Wording check" sub="Phrases in a job ad that may put people off or point at age, gender, background or disability." />
      <RoleNote need="rules" />
      <Note tone="amber" className="mb-4">This is a word list, not a judgement. It misses things and sometimes flags harmless use. It is no assurance that an ad is lawful or free of bias.</Note>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h2 className="text-xl">Try some text</h2><Field label="Text to check" className="mt-2"><LimitedArea rows={4} value={trial.text} limit={MAX.job} onValue={(text) => setTrial({ text })} className={fieldCls} /></Field></Card>
        <BiasPanel text={trial.text} rules={s.rules} />
      </div>
      <section aria-labelledby="team-h" className="mt-6">
        <h2 id="team-h" className="text-xl">Team phrases</h2>
        {can && (
          <Card className="mt-2">
            <form noValidate onSubmit={(e) => { e.preventDefault(); if (act((x) => addRule(x, form), "Phrase added", true)) clear(); }}>
              <div className="grid gap-3 sm:grid-cols-2">{FIELDS.map(([k, label, max]) => <Field key={k} label={label}><LimitedInput value={form[k]} limit={max} onValue={(v) => set({ [k]: v })} className={fieldCls} /></Field>)}</div>
              <Button type="submit" className="mt-3">Add phrase</Button>
            </form>
          </Card>
        )}
        {s.rules.length === 0 ? <div className="mt-3"><Empty title="No team phrases" body="Add words your team wants flagged." /></div> : (
          <ul className="mt-3 space-y-3">{s.rules.map((r, i) => (
            <li key={r.id}><Card>
              <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" disabled={!can} checked={r.enabled} onChange={(e) => act((x) => updateRule(x, r.id, { enabled: e.target.checked }), e.target.checked ? "Phrase on" : "Phrase off", true)} />Flag phrase {i + 1}</label>
              <div className="grid gap-3 sm:grid-cols-2">{FIELDS.map(([k, label, max]) => <Field key={k} label={label}><LimitedInput aria-label={`${label}, phrase ${i + 1}`} disabled={!can} value={r[k]} limit={max} onValue={(v) => act((x) => updateRule(x, r.id, { [k]: v }))} className={fieldCls} /></Field>)}</div>
              {can && <Button variant="ghost" className="mt-2" aria-label={`Delete phrase ${i + 1}`} onClick={() => setRemoving(r)}>Delete</Button>}
            </Card></li>
          ))}</ul>
        )}
      </section>
      <section aria-labelledby="built-h" className="mt-6">
        <h2 id="built-h" className="text-xl">Built-in checks</h2>
        <ul className="ledger mt-2">{RULES.map((r) => <li key={r.id} className="grid gap-x-5 gap-y-1 p-3 sm:grid-cols-[10rem_minmax(0,1fr)_15rem] sm:items-baseline"><p><mark className="ev break-words text-sm font-semibold">{r.eg}</mark><span className="kicker mt-1 block">{r.category}</span></p><p className="min-w-0 break-words text-sm">{r.why}</p><p className="min-w-0 break-words text-xs text-muted-foreground">{typeof r.fix !== "string" ? "Offers a rewrite where the sentence allows it" : r.fix ? `Suggests: “${r.fix}”` : "Advice only"}</p></li>)}</ul>
      </section>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title="Delete this phrase?" yes="Delete phrase" onYes={() => act((x) => removeRule(x, removing!.id), "Phrase deleted", true)}><p>“{removing?.phrase}” will no longer be flagged.</p></Confirm>
    </>
  );
}
