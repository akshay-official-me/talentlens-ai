"use client";
import { useState } from "react";
import { LimitedInput } from "@/components/app/limited";
import { ResetDialog, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { Button, Card, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { updateSettings } from "@/lib/actions";
import { allowed, MAX } from "@/lib/db";
import { download } from "@/lib/download";
import { useUnsaved } from "@/lib/use-db";

export default function SettingsPage() {
  const { s } = useWorkspace();
  const act = useAct();
  const unsaved = useUnsaved();
  const admin = allowed(s, "admin");
  const saved = s.settings.workspace;
  const [name, setName] = useState(saved);
  const [seen, setSeen] = useState(saved);
  const [resetting, setResetting] = useState(false);
  if (seen !== saved) { setSeen(saved); setName(saved); }
  // Saved on every keystroke, so a reload, tab close or Back loses nothing. A blank name keeps the last one.
  const change = (v: string) => { setName(v); if (v.trim()) { setSeen(v); act((x) => updateSettings(x, v)); } };
  return (
    <>
      <PageHeader title="Settings" />
      <RoleNote need="admin" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl">Workspace</h2>
          <Field label="Workspace name" className="mt-3"><LimitedInput disabled={!admin} value={name} limit={MAX.workspace} onValue={change} className={fieldCls} /></Field>
          <p className="mt-1 text-xs text-muted-foreground" role="status">{name.trim() ? (unsaved ? "Not saved in this browser." : "Saved as you type.") : `A name is needed; “${saved}” is kept until you type one.`}</p>
        </Card>
        <div className="space-y-4">
          <AIModePanel liveText="Before anything is sent you see the exact text for the provider you pick, can edit it, and confirm. It starts as the job ad, requirements and redacted resumes." />
          <Card><h2 className="text-xl">Appearance</h2><div className="mt-2 flex items-center gap-3"><ThemeToggle /><span className="text-sm text-muted-foreground">Switch between light and dark</span></div></Card>
          <Card><h2 className="text-xl">Your data</h2><p className="mt-1 text-sm text-muted-foreground">Everything stays in this browser. The backup holds candidate names, full resumes and notes, signed off or not.</p>
            <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={() => download("talentlens-backup.json", JSON.stringify(s, null, 2), "application/json")}>Download backup</Button><Button variant="danger" disabled={!admin} onClick={() => setResetting(true)}>Reset demo data</Button></div></Card>
        </div>
      </div>
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
    </>
  );
}
