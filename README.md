# TalentLens AI

**Demo project.** A resume screening workspace for small hiring teams that shows its evidence. A person makes every decision; the tool only organises evidence.

- Live demo: https://talentlens-ai-cy0.pages.dev (one click opens a sample workspace; no sign-up, no key).

**Source:** https://github.com/akshay-official-me/talentlens-ai
- Everything in the sample is fictional: the agency, companies, people and resumes. The plans on the billing page are invented too; nothing is sold.

## What it does
- **Roles:** create one from a job ad, set weighted requirements, add resumes, screen, compare candidates side by side.
- **Evidence per requirement:** met, partly evidenced or not evidenced, with the resume line behind it. A reviewer can override any verdict.
- **Blind review (on by default):** pattern-based, not exhaustive. Rules hide the candidate's name, common formats of contact details, addresses and links, birth, age, gender and similar lines, and education years, on screens, in exports and in the text prepared for an AI provider. See the limits below.
- **Check before send (AI mode):** before screening or asking for interview questions, you see the exact instructions and message for each request, can edit each message, and nothing goes out until you press send. What is sent is what the box shows. If the resume, job ad, requirements, blind setting or findings change after an edit, the edit is set aside and shown to you, and you choose to use or discard it. Edits are kept in this browser's storage, and are removed with their candidate or role.
- **Job-ad wording check:** 12 built-in rules plus your team's own phrases. A one-click rewrite is offered only where the sentence stays whole; the rest is advice.
- **Fairness panel:** selection rates by group with the four-fifths heuristic on fictional sample labels, and a name-swap check on the keyword matcher.
- **Human gate:** shortlisted and not-shortlisted decisions need a written reason before sign-off. Each decision is tied to the exact resume, requirements, evidence and score. If any of them changes, the decision and the sign-off are withdrawn.
- **Signed shortlist:** CSV (formula-injection safe), print or PDF, and a names-off share link.
- **Workspace pages:** overview, candidate pool, decision queue, analytics, activity, team roles, integrations, billing, settings with JSON backup. Light and dark, keyboard palette.

## Honest limits
- **Demo mode is a keyword matcher, not an AI model.** It is deterministic, and it misses synonyms and context. Read the quoted line, not just the score.
- **Bring-your-own-key mode** calls OpenAI, Anthropic or Gemini from your browser. The key stays in memory only. Replies stream on screen, a cut-off reply is refused, and nothing is sent without your confirmation. It has been tested with mocked replies only, never with a real key.
- **Confidence is not accuracy.** In demo mode it is match strength from a keyword count. In AI mode it is the model's own claim, or "none given".
- **Redaction is pattern-based, not exhaustive.** It hides common formats and common field labels. The rules lean towards leaving text in rather than erasing work, so check the exact outgoing text and delete what should not leave. Known gaps (examples, not a complete list):
  - **Pronouns in sentences, work-history dates, employers, schools and places stay.**
  - **Names:** a nickname not written beside the full name or after "goes by", "known as", "call me" or "nickname:" ("friends call her Pia", "Pia (nickname)"); mid-sentence or in brackets, "known as" and "call me" count only with your name close before them; initials without a "Signed" or "Initials" label; other people's names (referees, managers).
  - **Age and personal life in prose:** "born in Leeds" or "date of birth" with no date after it, "I turned 34 last May", "thirty-four years old", family ("mother of two"), health, religion or memberships, veteran status. Labels outside the covered list ("Jahrgang", "Passport:", "Visa:") stay. Birth places with a lowercase linking word are missed ("Born in Newcastle upon Tyne, 1990" is still sent).
  - **Contacts:** a short number with no label, symbol or hyphen ("555 0134"), numbers in words, an account name after a label that is not covered ("Handle:") or with no colon ("Skype sunflower.92"), a plain word after a social label when more words follow it ("GitHub: sunflower and more"), anything after "Portfolio:" that is not a link, a plain word after a social label and a dash ("Skype - sunflower"), while a single word after a social label and colon is hidden even when it is work ("Discord: bots"), "GitHub/sunflower" written with a slash, a capitalised word before a spaced "@" and a capitalised word ("Engineer @ Acme" is read as a job, not an email), "X:" followed by a plain word, and web addresses with other endings (.in, .us, .sh and more) or in mixed case with a two-letter country ending ("Sunny.Nl").
  - **Addresses** are caught after an "Address:" label, on common English and German street forms and with UK, Canadian and US postcodes. French, Portuguese and many other forms stay.
  - **Photos:** only photo fields, photo-only entries and image files named photo, headshot, portrait or selfie are removed. A sentence that mentions a photo stays.
  - **Too much can be hidden:** other product or company names that look like web addresses ("etsy.com", "Serilog.Sinks.io"), long numbers such as order or ID numbers (read as phone numbers), years on a line that reads as education although it is a job there ("Lecturer, University of Leeds 2008"), a short "Photo:" entry that is really about work, age-like phrases in work text ("a 20 year old billing system", "aged 11 to 16"), a line shaped like a personal field ("Race - results service"), code names that look like contacts ("@angular/core", "logger.info"), and short codes read as a postcode or street ("365 Shared Drive"), and "born" followed by up to four capitalised words and a year, even about work ("Born in Amazon Web Services, 2019"). The "born" rule can also reach across a full stop or catch a month-like word without a year.
  - Blind text shows dashes, spaces and similar characters in a plain form.
- **Long lines** are quoted as evidence in pieces of at most 600 characters.
- **After an update** that changes what is hidden, a saved quote changes and its decision is withdrawn for a fresh look.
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

## Auto-deploy

Every push to `main` runs lint, tests, build and browser tests in [GitHub Actions](https://github.com/akshay-official-me/talentlens-ai/actions). If all pass, the build is deployed to https://talentlens-ai-cy0.pages.dev (Cloudflare Pages).
