# TalentLens AI

**Demo project.** An explainable resume screen for staffing agencies and HR talent leads. A person makes every decision; the tool only organises evidence.

- Live demo: deployed by the Tech Lead after QA (URL in PROGRESS.md once published).
- Everything in the sample is fictional and synthetic: the role (Senior Supply Chain Data Analyst at "Brightwell Freight Systems", via the invented "Harbourline Talent"), the eight resumes and their names. No real people, no real PII.

## What it does
- **Fit score per requirement**, each with the exact resume line quoted as evidence and a one-line reason. Must-haves count double.
- **Blind mode (on by default):** hides names, contact details, photo lines, age or birth date and graduation years, in the list, the evidence and the exported CSV.
- **Bias check on the job ad:** 12 keyword rules (age, gender-coded, national origin, family status, appearance, disability, similarity bias) with one-click neutral rewrites.
- **Fairness check on the sample set:** selection rates by gender and age band with the four-fifths rule, plus an identity test showing the keyword matcher's score does not change when names are swapped or identity details removed.
- **Human decision gate:** every candidate needs *your* Shortlist / Hold / Not shortlisted. The tool never rejects anyone. Export needs all decisions, written reasons, your name and a confirmation.
- **Shortlist CSV with reasons** (formula-injection safe) and a print view. A labelled **time-saved example** with editable assumptions.
- Reviewer can override any requirement verdict; scores recompute and the edit is labelled.

## Honest limits
- **Demo mode is a keyword matcher, not an AI model.** It is deterministic and explainable, and it misses synonyms and context. It never pretends to be live generation.
- **Live mode (bring your own key)** calls OpenAI, Anthropic or Gemini straight from your browser. The key lives in memory only, is never saved, logged or sent anywhere but the provider, and is cleared on reload. Quotes from the model are checked against the resume and ignored if they are not there. Live mode has only been tested with mocked replies.
- Blind mode reduces bias risk but cannot remove every signal: work-history date ranges stay (needed for experience) and pronouns are not rewritten.
- The fairness check on eight people is illustrative, not statistics, and the four-fifths rule is a heuristic, not legal advice. The group labels are sample audit fields, never used for scoring. Real hiring decisions may be regulated (for example NYC Local Law 144, the EU AI Act): this demo is not a compliance product.
- Pasted resumes stay in your tab. In live mode they are sent to your chosen provider, so paste only fictional or consented resumes.

## Run it
```bash
npm ci
npm run dev        # http://localhost:3000
npm run lint && npm test && npm run build && npm run e2e   # e2e serves out/ on port 4474
```
Next.js 16 static export, React 19, TypeScript, Tailwind 4. Tests: Vitest (matcher, redaction, bias rules, fairness, CSV, live-reply validation) and Playwright in Chromium and Firefox, with axe-core (0 violations), 44px touch targets and no sideways scroll at 360px and 1280px, light and dark.

## Deploy
Static output in `out/`; `public/_headers` sets a strict CSP (connect-src limited to the three providers), X-Frame-Options DENY and more. Free tier of Cloudflare Pages is enough.

## Design
Own identity "lens": cool stone paper, deep pine ink and marigold for attention; mint on forest in dark mode. Bricolage Grotesque, Public Sans and JetBrains Mono, self-hosted via `next/font`. Custom SVG logo and hero.

MIT licence. Built by Akshay Kumar, AI engineer.
