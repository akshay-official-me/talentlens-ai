"use client";
import { useWorkspace } from "@/components/app/workspace";
import { Meter } from "@/components/kit/charts";
import { Card, Chip, Note, PageHeader } from "@/components/kit/ui";
import { MAX } from "@/lib/db";

const PLANS = [
  { name: "Demo", price: "US$0", seats: "This browser", points: ["Keyword evidence matcher", "Bring your own AI key", "All exports"], current: true },
  { name: "Team", price: "US$8", seats: "per person, per month", points: ["Shared workspace", "Tracking system and calendar connections", "Sign-off history"] },
  { name: "Business", price: "US$15", seats: "per person, per month", points: ["Single sign-on", "Retention rules", "Priority support"] },
];
export default function Billing() {
  const { s } = useWorkspace();
  const usage = [{ label: "Roles stored", value: s.order.length, max: MAX.roles }, { label: "Candidates in the pool", value: s.peopleOrder.length, max: MAX.people }, { label: "Team wording rules", value: s.rules.length, max: MAX.rules }];
  return (
    <>
      <PageHeader title="Usage & billing" sub="Usage is counted from this browser. No payment details are ever asked for." />
      <Note className="mb-4">The paid plans and prices below are made up to show the screen. Nothing here can be bought.</Note>
      <div className="grid gap-3 sm:grid-cols-3">{usage.map((u) => <Card key={u.label}><p className="text-sm font-semibold">{u.label}</p><p className="mb-2 font-display text-2xl font-bold">{u.value} <span className="text-base text-muted-foreground">of {u.max}</span></p><Meter value={u.value} max={u.max} label={u.label} /></Card>)}</div>
      <ul className="mt-5 grid gap-3 lg:grid-cols-3">
        {PLANS.map((p) => <li key={p.name}><Card className="h-full" bar={p.current ? "var(--primary)" : undefined}><div className="flex items-center justify-between gap-2"><h2 className="text-xl">{p.name}</h2><Chip tone={p.current ? "ok" : "plain"}>{p.current ? "Current" : "Illustrative"}</Chip></div><p className="mt-2 font-display text-3xl font-bold">{p.price}</p><p className="text-xs text-muted-foreground">{p.seats}</p><ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{p.points.map((x) => <li key={x}>{x}</li>)}</ul></Card></li>)}
      </ul>
    </>
  );
}
