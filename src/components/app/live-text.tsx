"use client";
/** A model's reply as it arrives. The newest end stays in view; it is not saved from here. */
export function LiveText({ label, text }: { label: string; text: string }) {
  return (
    <figure className="mt-2">
      <figcaption className="kicker mb-1">{label}</figcaption>
      <div role="region" aria-label={label} tabIndex={0} className="flex max-h-40 flex-col-reverse overflow-y-auto rounded-lg border border-border bg-background p-3 font-mono text-xs">
        <p data-testid="live-text" className="whitespace-pre-wrap break-words">{text}</p>
      </div>
    </figure>
  );
}
