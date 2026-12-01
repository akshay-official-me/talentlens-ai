# QA report: talentlens-ai

Reviewed commit **bc8a669**, live https://talentlens-ai-cy0.pages.dev, checked 1 Dec 2026 by QA & Security Engineer.

## Verdict: FAIL (two small fixes, then it is a PASS)
## Design review: no generic AI look: PASS

## Must fix before shipping (both are small)
1. **Blind mode leaks part of the email address (medium).** `src/lib/redact.ts`: the name replacement runs before the email replacement, so `priya.raghunathan@example.test` becomes `[name].[name]@example.test`, and the email pattern then no longer matches because `[` is not a word character. Result: the email domain stays visible for 4 of 8 candidates, and for C-02 the first initial too (`m.[name]@example.test`). The same text is sent to the provider in "Use my own key" mode (seen in the request body, mocked provider). Fix: run the `[\w.+-]+@...` and phone replacements first, then the name tokens; add a unit test that no `@` and no name fragment survives `redact()` for all 8 sample resumes.
2. **One-click bias rewrites produce broken sentences (medium).** Applying all six fixes to the sample ad gives: "want a comfortable with modern data tools who is a great alignment with our stated team values ... is a fluent English communication, ideally a applicants at any career stage". For a bias tool the suggested fix must read correctly. Fix: rewrite each as a full replacement phrase that fits the grammar (e.g. "digital native" -> "someone who works confidently with modern data tools"; "culture fit" -> "strong match with our team values"; "native English speaker" -> "fluent English speaker"; "recent graduate" -> "candidate at any career stage"), or show a preview before applying.

## Should fix (low)
- Each bias rule flags only its first match (`RULES` + `exec`). A second "young", "ninja" or "single" in the same ad is not flagged until the first is fixed. Use a global match and list each hit.
- CLS 0.166 on Lighthouse mobile (target under 0.1). Performance 89, Accessibility 100, Best Practices 100, SEO 100, LCP 0.9 s, TBT 210 ms. Reserve space for the hero illustration and the results column.
- A junior with "2 years" scores "Partial evidence" on the "5+ years" requirement, which can read as generous. Consider "Not met" below half the minimum.
- Dark mode checkbox ("I read the evidence...") is the native white box; style it. At 360px "Candidate C-01" wraps mid-token.

## What passed (live, evidence)
- Build from clean clone: lint clean, 21 unit tests, build OK, `npm audit` 0 vulnerabilities.
- Repo e2e against the live URL: 16/16 (Chromium; includes axe and 44px targets at 1280 and 360, light and dark, saved-dark and OS-dark on load, no hydration error).
- Demo mode: 8 candidates screened in under 1 s (0.85 s measured). Labelled "Keyword matcher (demo heuristic, not an AI model)" and deterministic.
- Evidence quotes: every quoted line for all 8 candidates (45 quotes) is an exact substring of the resume shown, in blind and non-blind view; 0 mismatches. Requirements with no match show "No supporting line in the resume."
- Blind mode on by default: no name, "Age", photo line, phone or graduation year in the page text or HTML for any candidate (education lines show `[year]`). Toggling it off shows names and ages. Only defect is item 1 above. Work-history dates stay visible and the UI says so.
- Bias check: all 6 planted phrases flagged with a reason and a fix; a stress ad with 9 different patterns flagged all 9 categories. Fix buttons remove the flag.
- Fairness maths: independently recomputed from the sample data (top 4 by score): gender 67% / 25% / 100%, ratios 67 / 25 / 100%; age 40% / 67%, ratios 60 / 100%. All match. After shortlisting other candidates the panel switches to "your shortlist" and recomputes correctly (33% / 75% / 0%, ratio 44% / 100% / 0%). Name-swap test shows max score change 0 and is scoped honestly to the keyword matcher. Small-sample caveat shown.
- Human gate: export disabled with 8 undecided, then with no shortlist, no reviewer, no acknowledgement; each blocker is listed in text. Shortlist and "Not shortlisted" need a reason. CSV has shortlisted candidates only (5 of 9 in my run, "Hold" excluded), with reviewer, time, method and blind flag. Nobody is auto-rejected.
- CSV injection: name `=HYPERLINK(...)`, reasons `=1+1`, `@SUM(A1)`, `-2+3`, `+cmd|x`, tab-led, and reviewer `=1+1` are all prefixed with `'`. Quotes doubled, newlines flattened, UTF-8 BOM present.
- XSS: `<img onerror>`, `<script>`, `<svg onload>` in job ad, requirement label, candidate name and resume text render as text. 0 injected nodes, 0 dialogs, 0 external requests in demo mode.
- BYOK (provider mocked, no real key): key never in localStorage, sessionStorage or cookies, field empty after reload. A model reply with invented quotes scored 0/100 (quotes not in the resume are dropped). A 401 shows "check your API key" with Try again. Header labels the method "quotes verified against the resume".
- Time saved: titled "a labelled example", "assumptions, not measurements".
- Empty state ("No screen yet"), empty job ad ("Add a job description (at least 20 characters)"), invalid requirements: clear messages.
- CSP, X-Frame-Options DENY and nosniff present on 3 of 3 curls (all HTTP 200, no 522).
- Fonts load (Bricolage Grotesque headings, Public Sans body, JetBrains Mono); no horizontal scroll at 360 or 1280; 0 console errors; no #418; dark applies on load from saved choice and from OS preference.

## Design review: no generic AI look: PASS
Screenshots in `docs/design-review/qa-{1280,360}-{light,dark}-{1-home,2-results,3-fairness-gate}.png`.
- Distinct identity: deep green and amber on a pale sage ground, Bricolage Grotesque display type with a mono eyebrow, a custom resume-and-magnifier illustration. It differs from flowpilot-ai, insightboard-ai and researchteam-ai (serif editorial).
- Reads as a product: evidence highlighted in the resume's own words, rank and score meter per candidate, real tables for fairness with status chips, and a gate that lists exactly what blocks export.
- Light and dark are both designed (contrast holds), not inverted. Nits: the "Evidence found" chip touches the illustration border, the dark checkbox is unstyled.

## Not verified
Live BYOK with a real provider key (mocked only); Firefox and WebKit on the live site (repo e2e passes Firefox locally per PROGRESS.md, not re-run live); the Print button output; screen reader use; reduced motion.

---

# Round 2: re-check of ffe4712 (live, 1 Dec 2026)

## Verdict: FAIL on one new one-line regression. Both blocking fixes from round 1 PASS.
## Design review: no generic AI look: PASS (unchanged; screenshots `docs/design-review/qa2-*`)

## Blocking fix 1, blind-mode email leak: PASS
- Live blind view: no `@example.test`, no name fragment, no initial, no phone, no age in page text or HTML for all 8 candidates (round 1: 4 of 8 leaked the domain, C-02 an initial).
- Own-key mode (provider mocked): request body contains no name, email fragment or age (round 1 body had `m.[name]@example.test`). Quotes still match the resume (0 mismatches); invented quotes still score 0; key not stored.
- Repo unit tests 24/24 (was 21).

## Blocking fix 2, grammatical bias rewrites: PASS
Applying all six fixes to the sample ad now reads: "we are a collaborative team and want someone comfortable with modern data tools who is a strong match with our stated team values. Our ideal skilled analyst is fluent in English, ideally someone at any career stage who can keep up with the pace." Grammatical. All six flags clear.

## New defect (must fix, one line): duplicate React keys break the bias list when a rule matches more than once
Flagging every match (the round 1 "should fix") works: the stress ad now shows 13 flags. But `src/components/job-panel.tsx:37` uses `key={f.ruleId}`, which is no longer unique. With two matches of one rule (e.g. "young and dynamic ... Young professionals"), after the first click the list goes stale: the fixed phrase stays listed, the list grows (8 to 10 buttons) and later buttons do nothing (reproduced 8 clicks in a row; ad text unchanged after the first). The sample ad (one match per rule) is unaffected, so the default demo path works.
Fix: `key={`${f.ruleId}-${f.index}`}`. Add an e2e that pastes a repeated-phrase ad and fixes all flags.

## Other results
- Clean clone: lint clean, 24 unit tests, build OK, audit 0.
- Repo e2e on live: 16/16 (axe and 44px at 1280 and 360, light and dark, saved and OS dark on load, no hydration error).
- Lighthouse mobile, 3 runs: Performance 94 / 96 / 96, Accessibility 100, Best Practices 100, SEO 100, LCP 0.9 s, **CLS 0** (was 0.166).
- CSP, X-Frame-Options DENY, nosniff on 3 of 3 curls (HTTP 200). Fonts load, no overflow at 360 and 1280, 0 console errors, no #418. Fairness maths, quote matching, gate and CSV safety re-run: unchanged and passing.
- Design: same green and amber identity, screenshots at 1280 and 360, light and dark, three views each. Nothing regressed.
- Not verified: live own-key mode with a real key, Firefox and WebKit on live, Print output, screen reader, reduced motion.

---

# Round 3: re-check of a8d82fe (live, 1 Dec 2026)

## Verdict: PASS (functional and design). Round 1 and round 2 blockers are all closed.
## Design review: no generic AI look: PASS (unchanged since round 2; screenshots `docs/design-review/qa2-*`)

## Duplicate-key fix: PASS
Repeated-phrase ad, one fix click at a time on live: "We need a young and dynamic ninja. He will lead. Send a photo. Young professionals at Young Systems; use ninja-grade tools. Must be single." The flag list shrinks on every click, 8 -> 7 -> 6 -> 5 -> 4 -> 3 -> 2 -> 1 -> 0, and the ad text changes each time (before the fix the list stuck at 10 and nothing changed after click 1). Both "Young" matches and "ninja-grade" are flagged and fixable.
- New e2e added: `e2e/flow.spec.ts` "bias check: a repeated phrase is flagged each time and every fix button keeps working" (fills a repeated-phrase ad, fixes the first flag until none are left, asserts the count drops by one each time).
- Repo e2e against the live URL: **17/17** (axe and 44px at 1280 and 360, light and dark, both dark modes on load, no hydration error). Clean clone: lint clean, 24 unit tests.
- CSP and 200 on 3 of 3 curls.

## Low, cosmetic (not blocking)
- Rewrites are phrase-level, so they can read oddly in unusual sentences: "ninja" becomes "collaborative skilled." in "a collaborative ninja"; "He will lead" becomes "they will lead" (lowercase at sentence start); removing "Send a photo." leaves ".."; "Young Systems" (a company name) is flagged. The sample ad and its six rewrites read correctly.

## Not verified
Live own-key mode with a real key, Firefox and WebKit on live, Print output, screen reader, reduced motion.
