"use client";
import Link from "next/link";
import { useState } from "react";
import { Strip } from "@/components/app/matrix";
import { nameOf, roleName, RoleNote, Score } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Empty, Field, fieldCls, linkCls, Note, PageHeader } from "@/components/kit/ui";
import { decide, roleHref } from "@/lib/actions";
import { allowed } from "@/lib/db";
import { queue, verdictOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import { redact } from "@/lib/redact";

export default function Queue() {
  const { s } = useWorkspace();
  const act = useAct();
  const [role, setRole] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const all = queue(s);
  const key = (x: (typeof all)[number]) => `${x.r.id}/${x.cid}`;
  const list = all.filter((x) => !role || x.r.id === role);
  const chosen = list.filter((x) => picked.includes(key(x)));
  const can = allowed(s, "decide");
  const hold = () => {
    if (act((state) => chosen.reduce((acc, x) => (acc.error ? acc : decide(acc.s, x.r.id, x.cid, "hold")), { s: state } as ReturnType<typeof decide>), `${chosen.length} put on hold`, true)) setPicked([]);
  };
  return (
    <>
      <PageHeader title="Decision queue" sub="Every screened, undecided candidate on a live role, most evidenced first." />
      <RoleNote need="decide" />
      <Note className="mb-3">Several can be put on hold at once. Shortlisting or not shortlisting is done one person at a time, with the evidence in front of you and a reason.</Note>
      <Field label="Role" className="max-w-md"><select value={role} onChange={(e) => { setRole(e.target.value); setPicked([]); }} className={fieldCls}><option value="">All roles</option>{[...new Map(all.map((x) => [x.r.id, x.r])).values()].map((r) => <option key={r.id} value={r.id}>{roleName(s, r)}</option>)}</select></Field>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{list.length} of {all.length} waiting{chosen.length ? ` · ${chosen.length} selected` : ""}</p>
      {can && list.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 pr-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={chosen.length === list.length} onChange={(e) => setPicked(e.target.checked ? list.map(key) : [])} />Select all shown</label>
          {chosen.length > 0 && <Button onClick={hold}>Put {chosen.length} on hold</Button>}
        </div>
      )}
      {list.length === 0 ? <div className="mt-3"><Empty title="Nothing to decide" body="Roles that need screening are not listed until the screen is run." action={<Link href="/app/roles/" className={linkCls}>All roles</Link>} /></div> : (
        <ul className="ledger mt-2">{list.map((x) => {
          const gaps = x.r.run!.items[x.cid].filter((it) => x.r.run!.reqs.find((q) => q.id === it.reqId)!.kind === "must" && verdictOf(s, x.r, x.cid, it) !== "met").map((it) => safeText(s, x.r, x.r.run!.reqs.find((q) => q.id === it.reqId)!.label));
          const quotes = x.r.run!.items[x.cid].filter((it) => it.quote && verdictOf(s, x.r, x.cid, it) !== "none");
          // The line most worth a look: a partly evidenced one, otherwise the fullest quote.
          const proof = quotes.find((it) => verdictOf(s, x.r, x.cid, it) === "partial") ?? [...quotes].sort((a, b) => b.quote.length - a.quote.length)[0];
          return (
            <li key={key(x)}><Card className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {can && <label className="flex h-11 w-11 shrink-0 items-center justify-center"><input type="checkbox" className="h-5 w-5" checked={picked.includes(key(x))} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, key(x)] : p.filter((k) => k !== key(x))))} /><span className="sr-only">Select Candidate {x.cid} for {roleName(s, x.r)}</span></label>}
              <Score value={x.score} size={48} />
              <div className="min-w-0 flex-1 basis-40">
                <Link href={`${roleHref(x.r.id, "candidates")}&c=${x.cid}`} className="flex min-h-11 items-center break-words font-semibold underline-offset-4 hover:underline">{nameOf(s.people[x.cid], x.r.blind)}</Link>
                <p className="break-words text-xs text-muted-foreground">{roleName(s, x.r)}</p>
                <p className="my-1"><Strip r={x.r} cid={x.cid} /></p>
                <p className="break-words text-xs">{gaps.length ? `Must-haves not fully met: ${gaps.join("; ")}` : "All must-haves met on paper"}</p>
              </div>
              {proof && <figure className="min-w-0 basis-full border-l border-border pl-4 md:basis-80 lg:basis-[28rem]"><figcaption className="kicker break-words">Quoted for: {safeText(s, x.r, x.r.run!.reqs.find((q) => q.id === proof.reqId)!.label)}</figcaption><blockquote className="mt-1 line-clamp-3 break-words text-sm"><mark className="ev">“{redact(proof.quote, s.people[x.cid].name)}”</mark></blockquote></figure>}
            </Card></li>
          );
        })}</ul>
      )}
    </>
  );
}
