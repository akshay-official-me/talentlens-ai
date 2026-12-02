"use client";
import { useState } from "react";
import { ResetDialog } from "@/components/app/parts";
import { Button, Note } from "@/components/kit/ui";
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <main className="mx-auto max-w-lg space-y-3 p-6">
      <h1 className="text-3xl">Something went wrong</h1>
      <Note tone="amber">This screen could not be shown. Your saved data is still in this browser.</Note>
      <div className="flex flex-wrap gap-2"><Button onClick={reset}>Try again</Button><Button variant="outline" onClick={() => setAsking(true)}>Reset demo data</Button></div>
      <ResetDialog open={asking} onClose={() => setAsking(false)} />
    </main>
  );
}
