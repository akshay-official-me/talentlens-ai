# TalentLens AI

**Demo project.** A resume screening workspace for small hiring teams that shows its evidence. A person makes every decision; the tool only organises evidence.

- Live demo: https://talentlens-ai-cy0.pages.dev (one click opens a sample workspace; no sign-up, no key).
- Everything in the sample is fictional: the agency, companies, people and resumes. The plans on the billing page are invented too; nothing is sold.

## What it does
- **Roles:** create one from a job ad, set weighted requirements, add resumes, screen, compare candidates side by side.
- **Evidence per requirement:** met, partly evidenced or not evidenced, with the resume line behind it. A reviewer can override any verdict.
- **Blind review (on by default):** pattern rules hide the candidate's name, common formats of contact details, addresses and links, birth, age, gender and similar lines, and education years, on screens, in exports and in anything sent to an AI provider. See the limits below.
- **Job-ad wording check:** 12 built-in rules plus your team's own phrases. A one-click rewrite is offered only where the sentence stays whole; the rest is advice.
- **Fairness panel:** selection rates by group with the four-fifths heuristic on fictional sample labels, and a name-swap check on the keyword matcher.
- **Human gate:** shortlisted and not-shortlisted decisions need a written reason before sign-off. Each decision is tied to the exact resume, requirements, evidence and score. If any of them changes, the decision and the sign-off are withdrawn.
- **Signed shortlist:** CSV (formula-injection safe), print or PDF, and a names-off share link.
- **Workspace pages:** overview, candidate pool, decision queue, analytics, activity, team roles, integrations, billing, settings with JSON backup. Light and dark, keyboard palette.

## Honest limits
- **Demo mode is a keyword matcher, not an AI model.** It is deterministic, and it misses synonyms and context. Read the quoted line, not just the score.
- **Bring-your-own-key mode** calls OpenAI, Anthropic or Gemini from your browser. The key stays in memory only. Replies stream on screen, and a cut-off reply is refused. It has been tested with mocked replies only, never with a real key.
- **Confidence is not accuracy.** In demo mode it is match strength from a keyword count. In AI mode it is the model's own claim, or "none given".
- **Redaction is pattern rules, not a guarantee.** Check the preview before sending anything. Known gaps:
  - Work-history dates, employers, schools and pronouns stay.
  - A nickname not written beside the name, and other people's names (referees, managers), can stay.
  - Addresses are caught after an "Address:" label, on common English and German street forms and with UK, Canadian and US postcodes. Others can stay.
  - A short phone number without a label inside a sentence, or a spelled-out one, can stay.
  - Only a small list of technology names that look like web addresses is protected, so some product names ending in .io or .ai may be hidden.
  - Blind text shows dashes, spaces and similar characters in a plain form.
- **Long lines** are quoted as evidence in pieces of at most 600 characters.
- **After an update** that hides more than before, a saved quote changes and its decision is withdrawn for a fresh look.
- **No compliance or unbiased-hiring claim.** A few fictional people are not statistics, and the four-fifths rule is a heuristic, not legal advice. Hiring tools may be regulated where you are.
- **Browser only.** Data lives in this browser's storage. Sign-in, team roles, API keys, integrations and billing are simulations, not security or working services.
- A share link carries its own data (candidate IDs, scores, which requirements were met; no names, quotes or reasons). It stays readable after you reopen the role.
- Use fictional or consented resumes only.

## Run it
```bash
npm install --include=dev
npm run dev        # http://localhost:3000
npm run lint && npx tsc --noEmit && npm test && npm run build && npm run e2e   # e2e serves out/ on port 4474
node scripts/hydration-check.mjs https://talentlens-ai-cy0.pages.dev 400 8
```
Next.js 16 static export, React 19, TypeScript, Tailwind 4. Vitest covers the domain rules; Playwright runs in Chromium and Firefox, with axe, 44px target and sideways-scroll checks in Chromium.

## Deploy
Static output in `out/` on Cloudflare Pages (free tier). `public/_headers` sets a CSP that limits connections to this site and the three AI providers.

Competitor notes from public pages: [research/COMPETITORS.md](research/COMPETITORS.md). `QA.md` records independent QA reviews.

MIT licence. Built by Akshay Kumar, AI engineer.
