"use client";
import Link from "next/link";
import { useState } from "react";
import { roleName } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { IconDownload } from "@/components/kit/icons";
import { Button, Card, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { roleHref } from "@/lib/actions";
import { formatTime } from "@/lib/dates";
import { MAX } from "@/lib/db";
import { download } from "@/lib/download";
import { csvCell, safeText } from "@/lib/exporter";

export default function Activity() {
  const { s } = useWorkspace();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [shown, setShown] = useState(40);
  const all = s.audit.slice().reverse().map((a) => ({ ...a, detail: Object.hasOwn(s.roles, a.role) ? safeText(s, s.roles[a.role], a.detail) : a.detail }));
  const rows = all.filter((a) => (!type || a.type === type) && (!q.trim() || `${a.detail} ${a.actor}`.toLowerCase().includes(q.trim().toLowerCase())));
  const csv = () => "﻿" + [["time", "who", "kind", "detail"], ...rows.map((a) => [a.at, a.actor, a.type, a.detail])].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return (
    <>
      <PageHeader title="Activity" sub={`Who did what in this browser. The last ${MAX.audit} entries are kept; it is not a tamper-proof record.`} actions={<Button variant="outline" disabled={!rows.length} onClick={() => download("activity.csv", csv(), "text/csv")}><IconDownload />Log CSV</Button>} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Search"><input data-search type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(40); }} placeholder="Words or a team member" className={fieldCls} /></Field>
        <Field label="Kind"><select value={type} onChange={(e) => { setType(e.target.value); setShown(40); }} className={fieldCls}><option value="">All kinds</option>{[...new Set(s.audit.map((a) => a.type))].sort().map((t) => <option key={t}>{t}</option>)}</select></Field>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{rows.length} entries</p>
      {rows.length === 0 ? <div className="mt-2"><Empty title="No entries match" body="Try other words or kinds." action={<Button variant="outline" onClick={() => { setQ(""); setType(""); }}>Clear filters</Button>} /></div> : (
        <ol className="mt-2 space-y-2">{rows.slice(0, shown).map((a) => <li key={a.id}><Card><p className="break-words text-sm">{a.detail}</p><p className="font-mono text-[11px] text-muted-foreground">{formatTime(a.at)} · {a.actor} · {a.type}</p>{Object.hasOwn(s.roles, a.role) && <Link href={roleHref(a.role)} className={`${linkCls} break-words text-xs`}>{roleName(s, s.roles[a.role])}</Link>}</Card></li>)}</ol>
      )}
      {rows.length > shown && <Button variant="outline" className="mt-3" onClick={() => setShown(shown + 40)}>Show more</Button>}
    </>
  );
}
