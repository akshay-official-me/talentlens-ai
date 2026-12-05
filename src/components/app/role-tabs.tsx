"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { roleName } from "@/components/app/parts";
import { Icon } from "@/components/kit/icons";
import { roleHref } from "@/lib/actions";
import { cn } from "@/lib/cn";
import type { State } from "@/lib/db";
import { liveRoles, openCandidates, screened, statusOf } from "@/lib/derive";

/** Workbook-style sheet tabs: each live role is a sheet, on the matrix and inside a role. */
export function RoleTabs({ s, canEdit }: { s: State; canEdit: boolean }) {
  const path = usePathname();
  const q = useSearchParams();
  const onRole = path.startsWith("/app/role/");
  if (path !== "/app/" && !onRole) return null;
  const list = liveRoles(s);
  const fallback = list.find((x) => x.applicants.some((c) => screened(x, c)) && openCandidates(x).length) ?? list[0];
  const wanted = q.get(onRole ? "id" : "role");
  const current = list.find((x) => x.id === wanted)?.id ?? (onRole ? "" : fallback?.id);
  return (
    <nav aria-label="Roles" className="no-print sticky bottom-0 z-20 flex gap-px overflow-x-auto border-t-2 border-foreground bg-muted px-2 pb-1">
      {list.map((r) => (
        <Link key={r.id} href={onRole ? roleHref(r.id) : `/app/?role=${r.id}`} scroll={false} aria-current={r.id === current ? "true" : undefined}
          className={cn("flex min-h-11 max-w-64 shrink-0 items-center gap-2 rounded-b-md border border-t-0 px-3 text-sm", r.id === current ? "border-foreground bg-card font-semibold" : "border-transparent text-muted-foreground hover:bg-card")}>
          <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", statusOf(s, r) === "signed off" ? "bg-ok" : statusOf(s, r) === "needs screening" ? "border border-foreground" : "bg-accent")} />
          <span className="truncate">{roleName(s, r)}</span>
        </Link>
      ))}
      {canEdit && <Link href="/app/new/" className="flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-semibold hover:underline"><Icon name="plus" size={16} />New role</Link>}
    </nav>
  );
}
