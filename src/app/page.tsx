"use client";
import Link from "next/link";
import { SiteShell } from "@/components/kit/site-shell";
import { IconCheck, IconEyeOff, IconFlag, IconLock, IconScale, IconQuote } from "@/components/kit/icons";
import { Card, linkCls } from "@/components/kit/ui";

const REPO = "https://github.com/akshay-official-me/talentlens-ai";
const cta = "inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold";
const FEATURES = [
  { icon: IconQuote, title: "Every score shows its evidence", body: "Each requirement is marked met, partly evidenced or not evidenced, with the resume line behind it. A line that is not in the resume is not counted." },
  { icon: IconEyeOff, title: "Blind review", body: "Pattern rules hide the candidate's name and the common ways of writing contact details, addresses, birth, age and gender lines and education years, on screen and before anything goes to an AI provider. Redaction is pattern-based, not exhaustive: check the text before it is sent to an AI provider." },
  { icon: IconFlag, title: "Wording check on the job ad", body: "Flags phrases linked to age, gender, origin or family status, says why, and offers a rewrite where the sentence stays whole; otherwise it gives advice. Add your team's own phrases." },
  { icon: IconScale, title: "Fairness panel", body: "Compares shortlist rates between groups on the fictional sample people, with the four-fifths rule of thumb. It is a prompt to look closer, not proof either way." },
  { icon: IconCheck, title: "A person decides", body: "Shortlist and not-shortlisted decisions need a written reason. A decision is withdrawn if the resume, requirements, evidence or score behind it changes." },
  { icon: IconLock, title: "Stays in your browser", body: "No account server. With your own AI key, you first see the exact text, can edit it, and confirm; only then does it go straight to the provider you pick. The key is held in memory only." },
];
const STEPS = [["Write the role", "Job ad plus requirements with the words that would evidence them."], ["Add candidates", "Paste or upload text resumes, or use the fictional ones."], ["Screen and read", "A keyword matcher, or your own AI key. Overrule any verdict with a note."], ["Decide and sign off", "Then export CSV, print, or copy a names-off share link."]];

export default function Landing() {
  return (
    <SiteShell name="TalentLens AI" tagline="Resume screening that shows its evidence" repo={REPO}>
      <div className="grid items-center gap-10 lg:grid-cols-[3fr_2fr]">
        <div>
          <p className="eyebrow">Demo project · fictional sample data</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">See why a candidate scored that way, <span className="mk">before you decide</span></h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">A screening workspace for small hiring teams: quoted resume evidence for each requirement, blind review, a job-ad wording check and a human sign-off. It does not hire or reject anyone.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground hover:opacity-85`}>Open the demo</Link>
            <a href="#how" className={`${cta} border border-foreground/30 bg-card hover:bg-muted`}>How it works</a>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">No sign-up, no card, no key needed. One click opens a sample workspace.</p>
        </div>
        <svg aria-hidden viewBox="0 0 320 190" className="mx-auto w-full max-w-sm">
          <rect x="8" y="8" width="304" height="174" rx="12" fill="var(--card)" stroke="var(--foreground)" strokeWidth="1.5" />
          <rect x="24" y="26" width="86" height="12" rx="3" fill="var(--foreground)" /><rect x="118" y="26" width="40" height="12" rx="3" fill="var(--foreground)" />
          <g stroke="var(--muted-foreground)" strokeWidth="3" strokeLinecap="round"><path d="M24 58h180M24 76h140M24 94h160" /></g>
          <rect x="24" y="112" width="200" height="22" rx="5" fill="var(--warn-bg)" /><path d="M32 123h170" stroke="var(--warn-fg)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="238" cy="128" r="30" fill="none" stroke="var(--accent)" strokeWidth="5" /><path d="M260 150l24 24" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" />
          <rect x="148" y="22" width="156" height="26" rx="13" fill="var(--ok-bg)" stroke="var(--ok-fg)" strokeWidth="1.5" /><text x="226" y="39" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ok-fg)">✓ Evidence found</text>
        </svg>
      </div>

      <section aria-labelledby="what-h" className="mt-16">
        <h2 id="what-h" className="text-3xl font-bold">What it does</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => <li key={f.title}><Card className="h-full"><f.icon width={24} height={24} className="text-accent" /><h3 className="mt-3 font-display text-lg font-semibold">{f.title}</h3><p className="mt-1 text-sm text-muted-foreground">{f.body}</p></Card></li>)}
        </ul>
      </section>

      <section id="how" aria-labelledby="how-h" className="mt-16 scroll-mt-4">
        <h2 id="how-h" className="text-3xl font-bold">How it works</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, b], i) => <li key={t}><Card className="h-full" bar="var(--primary)"><p className="eyebrow">Step {i + 1}</p><h3 className="mt-1 font-display text-lg font-semibold">{t}</h3><p className="mt-1 text-sm text-muted-foreground">{b}</p></Card></li>)}
        </ol>
      </section>

      <section aria-labelledby="limits-h" className="mt-16">
        <h2 id="limits-h" className="text-3xl font-bold">What it is not</h2>
        <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 text-muted-foreground">
          <li>Not a claim of legal compliance, and not a guarantee that hiring will be unbiased. Redaction and wording rules are patterns and can miss things.</li>
          <li>The built-in screen is a keyword matcher, not an AI model. It cannot judge quality, only whether the words you listed appear.</li>
          <li>Not a hosted team product: data lives in one browser, roles are a demo, and there is no applicant tracking, email or calendar connection.</li>
        </ul>
        <p className="mt-4"><a href={`${REPO}/blob/main/research/COMPETITORS.md`} className={linkCls} target="_blank" rel="noopener noreferrer">How it compares with other tools (research notes)</a></p>
      </section>
    </SiteShell>
  );
}
