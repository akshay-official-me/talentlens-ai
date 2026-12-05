import Link from "next/link";
/** Small dependency-free charts drawn from app data. Fills differ by pattern as well as colour. */
export function Fig({ title, note, children, table, wide }: { wide?: boolean; title: string; note?: string; children: React.ReactNode; table?: { head: string[]; rows: (string | number)[][] } }) {
  return (
    <figure className={`sheet min-w-0 p-4 sm:p-5 ${wide ? "lg:col-span-2" : ""}`}>
      <figcaption className="mb-3"><span className="block font-display text-lg font-semibold">{title}</span>{note && <span className="mt-0.5 block text-sm text-muted-foreground">{note}</span>}</figcaption>
      {children}
      {table && (
        <details className="mt-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground underline-offset-4 hover:underline">Show the numbers</summary>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${title}: data table`}>
            <table className="w-full min-w-[260px] text-left text-xs">
              <thead><tr className="border-b border-border text-muted-foreground">{table.head.map((h) => <th key={h} scope="col" className="py-1.5 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-border/60">{r.map((c, j) => <td key={j} className="py-1.5 pr-3">{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}
const FILL = ["var(--chart-a)", "repeating-linear-gradient(135deg, var(--chart-b) 0 4px, transparent 4px 7px)", "color-mix(in srgb, var(--muted-foreground) 28%, var(--card))"];
export function Legend({ names }: { names: string[] }) {
  return <ul className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">{names.map((n, i) => <li key={n} className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm border border-foreground/20" style={{ background: FILL[i] }} />{n}</li>)}</ul>;
}
/** Horizontal stacked bars. Each row's parts follow the legend order; the total is printed at the end. */
export function Bars({ rows, label, share }: { rows: { label: string; parts: number[]; fill?: string }[]; label: string; share?: boolean }) {
  const sum = (p: number[]) => p.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...rows.map((r) => sum(r.parts)));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {rows.map((r, k) => (
        <li key={k} className={share ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm lg:grid-cols-[19rem_1fr_4.5rem]" : "grid grid-cols-[minmax(0,7rem)_1fr_2rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_2rem]"}>
          <span className={share ? "break-words" : "truncate"} title={r.label}>{r.label}</span>
          <span className={share ? "order-last col-span-2 flex h-3.5 lg:order-none lg:col-span-1" : "flex h-3.5"} aria-hidden>{r.parts.map((n, i) => n > 0 && <span key={i} className="sweep block h-3.5 first:rounded-l-sm last:rounded-r-sm" style={{ width: `${(n / max) * 100}%`, background: r.fill ?? FILL[i] }} />)}</span>
          <span className="text-right font-mono text-xs font-semibold">{share ? `${r.parts[0]}/${sum(r.parts)} met` : sum(r.parts)}<span className="sr-only">: {r.parts.join(", ")}</span></span>
        </li>
      ))}
    </ul>
  );
}
export function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  return (
    <div className="ticket min-w-0 p-4 pl-5">
      <p className="kicker">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      {href && <Link href={href} className="mt-1 inline-flex min-h-11 min-w-11 items-center text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4">View<span className="sr-only"> {label}</span></Link>}
    </div>
  );
}
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-foreground" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>;
}
