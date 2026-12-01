"use client";
import { useAISettings } from "@/lib/ai-settings";
import { DEFAULT_MODELS, type Provider } from "@/lib/llm";
import { IconLock } from "./icons";
import { cn } from "@/lib/cn";

const providers: { id: Provider; label: string }[] = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "gemini", label: "Gemini" },
];

export function AIModePanel({ demoText, liveText }: { demoText?: string; liveText?: string } = {}) {
  const s = useAISettings();
  return (
    <section aria-labelledby="ai-mode-h" className="rounded-lg border border-border bg-card p-4">
      <h2 id="ai-mode-h" className="text-sm font-semibold">AI mode</h2>
      <div role="radiogroup" aria-label="AI mode" className="mt-2 grid grid-cols-2 gap-2">
        {([["demo", "Demo mode"], ["byok", "Use my own key"]] as const).map(([id, label]) => (
          <button key={id} role="radio" aria-checked={s.mode === id} onClick={() => s.setMode(id)}
            className={cn("min-h-11 rounded-md border px-3 py-2 text-sm", s.mode === id ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-muted")}>
            {label}
          </button>
        ))}
      </div>
      {s.mode === "demo" ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {demoText ?? "Demo mode replays realistic pre-recorded runs on sample data. No key, no cost, works for everyone."}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="prov">Provider</label>
            <select id="prov" value={s.provider} onChange={(e) => s.setProvider(e.target.value as Provider)}
              className="min-h-11 rounded-md border border-border bg-background px-2 py-2 text-sm">
              {providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <label className="sr-only" htmlFor="model">Model</label>
            <input id="model" value={s.model} onChange={(e) => s.setModel(e.target.value)} placeholder={DEFAULT_MODELS[s.provider]}
              className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </div>
          <label className="sr-only" htmlFor="key">API key</label>
          <input id="key" type="password" autoComplete="off" spellCheck={false} value={s.apiKey} onChange={(e) => s.setApiKey(e.target.value)}
            placeholder="Paste your API key" className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          <p className="text-xs text-muted-foreground">
            {liveText}{" "}<IconLock className="mr-1 inline" /> Your key stays in this browser tab&apos;s memory. It is never saved, logged or sent anywhere except directly to the provider you pick. Reloading clears it.
          </p>
        </div>
      )}
    </section>
  );
}
