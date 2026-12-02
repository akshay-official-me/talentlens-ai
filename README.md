# TalentLens AI

**Demo project.** A resume screening workspace for small hiring teams that shows its evidence. A person makes every decision; the tool only organises evidence.

- Live demo: https://talentlens-ai-cy0.pages.dev (one click opens a sample workspace; no sign-up, no key).
- Everything in the sample is fictional: the agency, companies, people and resumes. The plans on the billing page are invented too; nothing is sold.

## What it does
- **Roles:** create one from a job ad, set weighted requirements, add resumes, screen, compare candidates side by side.
- **Evidence per requirement:** met, partly evidenced or not evidenced, with the resume line behind it. A reviewer can override any verdict.
- **Blind review (on by default):** removes names, contact details, links, photo and age lines and years on education lines from screens, exports and anything sent to an AI provider.
- **Job-ad wording check:** 12 built-in rules plus your team's own phrases, with a suggested rewrite you pick.
- **Fairness panel:** selection rates by group with the four-fifths heuristic on fictional sample labels, and a name-swap check on the keyword matcher.
- **Human gate:** shortlisted and not-shortlisted decisions need a written reason before sign-off. Each decision is tied to the exact resume, requirements, evidence and score. If any of them changes, the decision and the sign-off are withdrawn.
- **Signed shortlist:** CSV (formula-injection safe), print or PDF, and a names-off share link.
- **Workspace pages:** overview, candidate pool, decision queue, analytics, activity, team roles, integrations, billing, settings with JSON backup. Light and dark, keyboard palette.

## Honest limits
- **Demo mode is a keyword matcher, not an AI model.** It is deterministic, and it misses synonyms and context. Read the quoted line, not just the score.
- **Bring-your-own-key mode** calls OpenAI, Anthropic or Gemini from your browser. The key stays in memory only. It has been tested with mocked replies only, never with a real key.
- **Redaction is pattern rules, not a guarantee.** Unusual formats can slip through, and work-history dates and pronouns stay. Check the preview before sending anything.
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

Competitor notes from public pages: [research/COMPETITORS.md](research/COMPETITORS.md). `QA.md` reviews the earlier single-page version.

MIT licence. Built by Akshay Kumar, AI engineer.
