"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LimitedInput } from "@/components/app/limited";
import { SiteShell } from "@/components/kit/site-shell";
import { Button, Card, Field, fieldCls, linkCls, Note, Skeleton } from "@/components/kit/ui";
import { signIn, signUp, type Result } from "@/lib/actions";
import { MAX, me, ROLE_LABEL, type State } from "@/lib/db";
import { DEMO_USER } from "@/lib/seed";
import { useDb } from "@/lib/use-db";

export default function SignIn() {
  const [s, update] = useDb();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "" });
  const [error, setError] = useState("");
  const go = (fn: (x: State) => Result) => {
    let e: string | undefined;
    update((x) => { const r = fn(x); e = r.error; return r.s; });
    if (e) setError(e); else router.push("/app/");
  };
  return (
    <SiteShell name="TalentLens AI" tagline="Resume screening that shows its evidence" repo="https://github.com/akshay-official-me/talentlens-ai">
      <div className="mx-auto max-w-xl">
        <h1 className="text-4xl">Sign in to the <span className="mk">demo workspace</span></h1>
        <Note className="mt-4">This is a demo with no accounts server and no passwords. Everything, including a profile you create, stays in this browser. The sample agency, Harbourline Talent, its clients and every candidate are fictional.</Note>
        {!s ? <div className="mt-5 space-y-3"><Skeleton className="h-12" /><Skeleton className="h-40" /></div> : <>
          {me(s) && <p className="mt-4 text-sm">You are signed in as <b>{me(s)!.name}</b>. <Link href="/app/" className={linkCls}>Open the workspace</Link></p>}
          <Button className="mt-5 w-full" onClick={() => go((x) => signIn(x, x.members.some((m) => m.id === DEMO_USER && m.status === "active") ? DEMO_USER : x.members.find((m) => m.status === "active")!.id))}>Open the one-click demo account</Button>
          <h2 className="mt-7 text-xl">Or try another role</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {s.members.filter((m) => m.status === "active").map((m) => <li key={m.id}><button type="button" onClick={() => go((x) => signIn(x, m.id))} className="ticket block min-h-11 w-full p-3 pl-5 text-left hover:bg-muted"><span className="block break-words font-semibold">{m.name}</span><span className="block text-xs text-muted-foreground">{ROLE_LABEL[m.role]}</span></button></li>)}
          </ul>
          <Card className="mt-7">
            <h2 className="text-xl">Create a demo profile</h2>
            <form noValidate className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); go((x) => signUp(x, form)); }}>
              <Field label="Your name"><LimitedInput autoComplete="name" value={form.name} limit={MAX.name} onValue={(name) => setForm((f) => ({ ...f, name }))} className={fieldCls} /></Field>
              <Field label="Email" hint="Not sent anywhere. Any address will do."><LimitedInput type="email" autoComplete="email" value={form.email} limit={MAX.email} onValue={(email) => setForm((f) => ({ ...f, email }))} className={fieldCls} /></Field>
              {error && <p role="alert" className="text-sm text-amber">{error}</p>}
              <Button type="submit" variant="outline">Sign up and start</Button>
            </form>
          </Card>
        </>}
      </div>
    </SiteShell>
  );
}
