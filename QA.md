# QA — talentlens-ai auto-deploy (2026-12-05) — **PASS**
Reviewer: QA & Security Engineer · commit `5aef125` · live https://talentlens-ai-cy0.pages.dev

| Check | Result |
|---|---|
| Action run | [push to main](https://github.com/akshay-official-me/talentlens-ai/actions/runs/47541639051): build + deploy succeeded, first attempt; 314 unit, 64 e2e (4 skipped) |
| Live | 200; CSP (matches public/_headers), nosniff, X-Frame-Options, Referrer-Policy; home page identical to this run's deployment; all home-page scripts 200 |
| Live smoke | demo sign-in → dashboard |
| Security | PR runs get no secrets (deploy gated to push on main); token permission read-only; no secret patterns or .env files in history; npm audit 0 |

Shared workflow findings: /data/portfolio/_qa/autodeploy-QA-2026-12-05.md

---

# QA report: talentlens-ai (last retest)

Reviewed commit **d82a8f5** (code 8bc4c9c), live https://talentlens-ai-cy0.pages.dev, checked 3 Dec 2026 (IST) by QA & Security Engineer. Scope set by ULTRON: the three items below only.

## Final verdict: PASS
## Design review: no generic AI look: PASS (carried from 8a386ee; this change touches no interface code)

| Item | Result |
|---|---|
| 1. The 9 failing birth-year lines | PASS (live): all 9 show as removed in the preview; no 1990, March or "12 03" in any mocked OpenAI, Anthropic or Gemini request |
| 2. Full test suite | PASS: clean clone lint, type check, 314/314 unit, build, `npm audit` 0; browser tests 64 passed / 4 skipped (Firefox accessibility scan) both locally and against live. The local run was repeated on a fresh port after finding that an old leftover server on the default port 4474 gets reused (it serves the main folder's build, not the clean clone; this may also apply to the 8a386ee local run, not the live runs) |
| 3. Edit and confirm before AI | PASS (live, mocked, all three providers, screening and interview questions): nothing sent before confirm; instructions and messages sent equal what was shown, edit included; key not saved or in URL; 0 page errors. Changed-input cases pass in the browser tests |

Live matches the commit: 33 built JS/CSS files identical (3 build-id manifests have per-build paths); origin/main is d82a8f5. No secret patterns in the new commits.

## Disclosed side effect: truthful
"born" plus up to four capitalised words and a year is removed even in work text. Confirmed: `Born in Amazon Web Services, 2019` is removed (live); a five-word name (`Born in Amazon Web Services Cloud Practice, 2019`) and `born in the cloud migration` are kept.

## Known gaps found, not blocking (outside this scope; no further round)
- `Born in Newcastle upon Tyne, 1990` is still sent: a lowercase word inside the place name breaks the rule. 2f0d4e5 hid most of it, so this is a leftover of the 8a386ee regression that my 9 lines did not include. Covered only by the general "not exhaustive" wording; worth one README line. (Local probe of the live code.)
- The side effect reaches slightly further than the README example: it can cross a full stop (`Born in AWS. Rebuilt 2019`), and a month-like word counts as a date without a year (`born in Amazon Web Services, 12 Marketplace integrations` leaves only "integrations"). Local probe.
- Non-blocking items in the 8a386ee report below still stand.

## Not verified
Real AI call with a real key, WebKit/Safari, screen reader, Firefox accessibility scan, Lighthouse, physical printer, real PDF-extracted resumes, competitor claims, the Developer's 400-load hydration check.

---

# Earlier report (final round, commit 8a386ee; superseded)

Reviewed commit **8a386ee** (app code 0894611), live https://talentlens-ai-cy0.pages.dev, checked 2 Dec 2026 by QA & Security Engineer.

## Final verdict: FAIL (the whole fixed list passes; one new privacy regression from this round blocks)
## Design review: no generic AI look: PASS

## Blocker (new in this round)
**Birth years that 2f0d4e5 removed are now sent to the AI provider.** Seen live in the preview and in the mocked request: `Born in New York, 1990` goes out unchanged. Same code, local probe against 2f0d4e5 (hidden then, visible now): `Born in Hong Kong in 1990`, `Born in the UK in 1990`, `Born in Leeds, England, 1990`, `Born in Los Angeles on 12 March 1990` (partly hidden before), `Born in St. Louis, 1990`, `BORN 12 MARCH 1990`, `date of birth 12 03 1990`, `DOB 12 03 1990`.
Why it blocks: these have a date after "born"/"date of birth", so they are not the intended trade-off, and the README's gap list only names the no-date cases. `Born in Leeds, 1990`, `Born: New York, 1990` and labelled date-of-birth lines are still hidden. The check-before-send screen lets a reviewer delete the text, which limits the harm but does not undo the regression.

**Exact fix** (`src/lib/redact.ts`, two lines; tried in a throwaway clone: all 9 lines above hidden, 305/305 tests pass, "born in the cloud migration" and "date of birth fields" still kept; not committed):
1. In `BORN`, replace the one-word place `(?:\p{Lu}[\p{L}-]+,? +(?:(?:on|in) +)?)?` with `(?:(?:the +)?(?:\p{Lu}[\p{L}.'-]*,? +){1,4}(?:(?:on|in) +)?)?`, and allow all-capital month names (add `JAN|…|DEC`, then `[A-Za-z]*`).
2. In `WHEN`, add the alternative `\d{1,2} \d{1,2} (?:19|20)\d{2}`.
Add the 9 lines to `tests/redact-classes.test.ts`.

No further fix round is planned, so Tech Lead/ULTRON decide: apply this fix and have it retested, or accept it as a known gap (then add it to the README). This verdict stays FAIL either way until the live site changes or the bar does.

## Fixed list
| Item | Result |
|---|---|
| 1. Must fix 1-3 from 2f0d4e5 | PASS: all 38 listed examples behave as required (local probe); a subset confirmed live in preview and request |
| 2. Check before send | PASS (live, mocked OpenAI, Anthropic, Gemini; screening and interview questions) |
| 3. Disclosure and README | PASS: "pattern-based, not exhaustive" sits on the check screen and talent page |

Item 2 detail: no AI request before confirm; instructions and every message sent equal what the boxes showed, edits included; empty, marker-less and over-limit text cannot be sent; provider, model, key or demo/BYOK change closes the review; a resume, job ad or blind change blocks send, and an older edit is shown read-only, kept, and used only if chosen (A>B>A shows it again as "Edited by you"); a change during a run stops it and saves nothing; restore, discard and candidate removal undo correctly; double click sends once; storage full keeps the edit on screen, warns, and sends what the box shows; the key is not saved or put in the URL.

## Nothing else broke (checked)
- Gates: clean clone lint, 305/305 unit, build, `npm audit` 0; e2e 64 passed / 4 skipped locally and against live. 32 built JS files identical to live (3 build-id manifests have per-build paths). Origin main is 8a386ee.
- Saved data: 2f0d4e5 data (local build) loads on live with identical decisions, reasons, notes and sign-off; c982a9c data as in earlier rounds (one old over-redacted quote has its decision and sign-off withdrawn, reason and notes kept).
- Evidence from edited text: a quote with a word removed is kept, marked on the card, shortlist and CSV, survives decision, sign-off and reload; editing the message alone leaves the sign-off; screening again withdraws it; removing the candidate and Undo brings quote and shortlist decision back.
- 360px and 1280px, light and dark: no sideways scroll, check-screen buttons at least 44px, 0 page errors, axe clean on screening and set-aside-edit views.
- Secrets: pattern scan of full git history, nothing found; no env or key files ever committed.

## Disclosure judgement
**The Developer's over-erasure examples are accurate.** `@angular/core`, `logger.info`, `Race - results service`, `a 20 year old billing system`, `aged 11 to 16` and `365 Shared Drive` are all erased, and the README says so and calls its list incomplete. No untrue claim found. The one gap in it is the blocker above.

## Non-blocking
- Disclosed trade-offs that also show text 2f0d4e5 hid: `GitHub: name / LinkedIn: name` or two spaces between (first plain-word handle stays), `GitHub: name (open source)`, `github/name`, `Email: Name @ Acme.co.uk` (keeps "Name"). `GITHUB: NAME` in all capitals also stays and is not spelled out.
- Column rule erases short work lines such as `Sex    education app in React` or `Age    verification service in Java` (covered by "a line shaped like a personal field").
- By design: removing a word like "not" from a message can turn a line into positive-looking evidence; it is marked as edited.
- With the screening check and an interview-question check both open, axe flags two regions with the same name (`landmark-unique`).
- Keyboard focus drops to the page body after pressing send.
- Earlier lows not re-run: half-typed invite, accessible-name mismatches, unknown-role h1, 404 main.

## Design review reasons (PASS)
The check screen uses the existing type, spacing and colours, plain copy, and reads well in both themes. Screenshots: `docs/design-review/qa5-{360,1280}-{light,dark}-send.png` (two viewed).

## Not verified
Real AI call with a real key, WebKit/Safari, screen reader, Firefox axe (skipped), Lighthouse, physical printer, real PDF-extracted resumes, competitor research, repeated landing-load hydration check.

---

# Earlier report (third round, commit 2f0d4e5)

Reviewed commit **2f0d4e5** (app code 47ca168), live https://talentlens-ai-cy0.pages.dev, checked 2 Dec 2026 by QA & Security Engineer.

## Verdict: FAIL (both earlier blockers' listed cases pass; redaction still breaks the bar, including new regressions)
## Design review: no generic AI look: PASS

All fixes are in `src/lib/redact.ts`. "Live" = seen in the preview and in the mocked provider request on the live site; "unit" = same code, probed locally.
Several of these were already in 2389ee5 and I missed them in earlier rounds; those marked NEW came with 47ca168.

## Must fix
1. **NEW: labelled WhatsApp numbers are now only half hidden (leak, regression).** Live: `WhatsApp: 07700 900 123` > `WhatsApp: [contact] 900 123`; `Phone / WhatsApp: 0412 345 678` > `[contact] 345 678`. Unit: `WhatsApp: 555 0134` > `[contact] 0134`; same for `Signal ID:`. 2389ee5 hid these whole (`Telegram: 070 123 45 67` was already half hidden). Cause: the account-name rule (`HANDLE`) eats the first digit group before the phone rules run. Fix: run the phone-label rule before `HANDLE`, or make `HANDLE` skip values starting with a digit, `+` or `(`.
2. **Real work evidence is erased.**
   - Live: `Validated date of birth fields in SQL and Excel for 5 years` > `Validated [age removed]for 5 years` (keyword matcher: SQL and Excel go from met to none). Same for `DOB records`; `born in the cloud migration` loses the next words. Fix: redact after `date of birth`/`DOB`/`born` only when a date follows.
   - Live: `Ran GitHub/GitLab pipelines` > `Ran GitHub: [contact] pipelines` (a GitLab requirement goes to none). Unit: `LinkedIn/Facebook ad campaigns`, `Portfolio: 40 enterprise accounts`, `Portfolio - risk management`; NEW `Facebook - Ads Manager`. Fix: `/` is not a label separator; after `:` or `-` hide only account-shaped values (@, digit, _ or ., or a lone word ending the segment), and for `Portfolio` only links.
   - Live, NEW: `warehouse (known as Snowflake) and tuned Snowflake costs` > both `Snowflake` become `[name]`. Fix: after `(` or `.`, require the person's own name beside "known as"/"call me"/"goes by".
   - Live: `Data Engineer @ Booking.com` > `Data [contact]`. Fix: with spaces around `@`, do not treat a job title and employer as an email.
3. **Common labelled personal details still reach the AI request.**
   - Live: `LinkedIn profile: …`, `GitHub username: …` (unit: `LinkedIn URL:`, `Skype name:`, `Linked In:`). Fix: allow `profile|url|username|name|handle|id` after the service name.
   - Live: `Current address: 14 Rue Victor Hugo, Lyon` (unit: `Residential`, `Permanent`, `Mailing address:`). The README says addresses are caught after an "Address:" label. Fix: allow those qualifiers.
   - Live: `Nationality/Citizenship: British`, `Gender/Pronouns: she/her`, `Date of Birth (DD/MM/YYYY): 12/03/1990`. Unit: `Gender identity: Woman`, `Sexual orientation: …`, `Birth Date 12/03/1990`, `Nationality (dual): …`. Fix: allow combined and bracketed field labels and add these fields.
   - Unit: `Cell #: 555 0134`, `Phone (mobile): 555 0134`, `Contact details: 555 0134`, and column layouts `Mobile<tab>555 0134`, `Nationality    British`, `Gender    Female` (common in text copied from PDFs). Fix: allow these label forms; treat a tab or 2+ spaces as the label separator.

Add every line above to `tests/redact-classes.test.ts`, both directions. This is the third redaction round: if the Developer cannot close it, the Tech Lead should decide on scope (for example, let the reviewer edit the outgoing text), since the disclosure alone does not cover erased evidence or common labels.

## Earlier blockers from 53ef8c6
| Blocker | Result |
|---|---|
| Photo rule deletes evidence lines | PASS: both sentences reach the request intact (live), the "photo sharing app" line meets SQL; `Photo: attached (headshot.jpg)` removed |
| Listed leaks and over-hiding | PASS for the listed cases (236 unit tests; `Citizenship:`, `Birth year:`, `SUNNY.COM` confirmed live). As classes: not complete, see 1 and 3 |

## Other checks that hold
- Exact outgoing text: matches the request for OpenAI, Anthropic and Gemini (live, mocked) and for interview questions (OpenAI shape); nothing sent before the click; opening it adds no horizontal overflow at 360 or 1280.
- "Pattern-based, not exhaustive" shown in the README and beside the preview, blind switch and outgoing text. The README is candid, but item 3 makes its address-label line misleading, and its over-hiding list does not cover item 2.
- Saved decisions: data made on a local 2389ee5 build loads on live with the same decisions, reasons and sign-off. c982a9c data: unchanged from last round (all kept, except the one old over-redacted quote, whose decision and sign-off are withdrawn, reason and notes kept: fails safe).
- Gates: clean clone lint, 236/236 unit, build, `npm audit` 0; e2e 56 passed / 4 skipped locally and against live (axe, 44px targets, overflow, light and dark, damaged data, sign-off, key, print); 30/30 JS chunks identical to live; 0 page errors in my live scripts; head equals origin/main.
- Secrets: pattern scan of full git history, nothing found; no env or key files ever committed.

## Non-blocking (rare forms or disclosed)
`aged 11 to 16`, `20 year old billing system`, `backlog age 30 days` lose the number; a bullet shaped like a field (`Gender: pay gap reporting…`, `Race - …`) is removed; `S3 2FA` read as a postcode, `365 Shared Drive` as a street; `@angular/core`, `logger.info`, `report.pl` (NEW), 10-digit counts read as contacts; `Call me Mondays` (NEW) hides "Mondays"; `sunflower at example.com` keeps "sunflower"; `.in` addresses and short `Photo: …` work entries (disclosed). AI mode lists one "Exact text" expander per candidate above the results, which will get long on big roles. Earlier lows not re-run: half-typed invite, accessible-name mismatches, unknown-role h1, 404 main.

## Design review reasons (PASS)
Same identity, type and spacing; the new expanders and notes use the existing system with plain copy. Screenshots: `docs/design-review/qa4-{1280,360}-{light,dark}-outgoing.png`.

## Not verified
Real AI call with a real key, WebKit/Safari, Firefox axe (skipped), Lighthouse, physical printer, real PDF-extracted resumes, competitor research, repeated landing-load hydration check (not repeated this round).

---

# Earlier report (second round, commit 2389ee5)

Reviewed commit **2389ee5** (app code bd75815), live https://talentlens-ai-cy0.pages.dev, checked 2 Dec 2026 by QA & Security Engineer.

## Verdict: FAIL (all nine earlier must-fixes pass; two new, small must-fixes remain)
## Design review: no generic AI look: PASS

## Must fix
1. **The photo rule deletes whole evidence lines (medium-high).** `src/lib/redact.ts`, `/^.*\b(photo|headshot|photograph)\b.*$/`. `Wrote SQL reports and Excel dashboards for 5 years for a photo sharing app` screens as **0 of 7 requirements**; the same line with "media sharing app" meets 2. Live, `Built a photo upload service with SQL` reaches the provider as `[photo removed]`. A photographer or photo-product engineer is scored unfairly. This was already in c982a9c and I missed it last round. Fix: remove only photo-attachment lines or segments (`Photo:`, `Photo attached`, `[photo]`, `headshot.jpg`, a segment that is only "photo"); keep sentences that mention photo or photograph. Add both sentences above as tests.
2. **Redaction gaps that the README does not list (medium).** All below stay visible, in the unit probe; the starred ones were also seen in the live mocked provider request:
   - `📞 555-0134`*, `Contact: 555 0134`
   - `SUNNY.COM`*, `Sunny.Dev`, `sunny.nl`*, `sunny.fr/work`, `Skype ID: sunflower.92`*, `WeChat: …`, `X: …`
   - `Birth year: 1990`*, `YOB: 1990`, `(b. 1990)`, `I am 34.`*, `34 years of age`, `Geburtsdatum: …`
   - `Citizenship: British`*, `Female, married, British citizen`*, `Female / Married`, `Gender**: Female`
   - `Robert Smith (Bobby)` keeps `(Bobby)` although it is beside the name; `Goes by Pia`; `Signed: P.R.`
   - also unlisted over-hiding: `booking.com` > `[contact]`*, `100 000 000 rows` and `SQL Server 2012/2014/2016/2019` > `[contact]`, work years become `[year]` on a line that says "school" or "Degree Analytics"*
   Fix (either per item): close the rule (cheap ones: 📞/☎/`Contact:` labels, case-insensitive domains plus common EU endings, Birth year/YOB/b./"years of age"/Citizenship, comma or slash personal lines, bracketed name after the full name), or add it to README "Known gaps" in plain words, including the over-hiding.

## Re-test of the earlier nine (live unless said)
| # | Earlier finding | Result |
|---|---|---|
| 1 | Redaction leaks | PASS: all 28 earlier cases hidden (unit); no candidate name in any mocked provider request or streamed text |
| 2 | Tech names and year ranges erased | PASS (unit) |
| 3 | Long line damaged after reload | PASS: 3,771-character line, quotes up to 599, identical after reload |
| 4 | Undo on Clear draft | PASS: title and job ad return |
| 5 | Undo after a later change | PASS: removed candidate returns with reason and notes; delete > undo restores pool, role, decision, notes; after a new screen, text returns and the decision is "undecided" (correct) |
| 6 | Upload replaces typed resume | PASS: asks first; Esc keeps the text |
| 7 | Broken wording fixes | PASS: 8 sample ads, no broken sentence; unsafe cases are advice only (unit) |
| 8 | Silent storage failure | PASS: alert on role and settings, backup holds the unsaved reason, recovers, no overflow at 360px dark |
| 9 | Streaming and confidence | PASS with mocked replies: text streams (names hidden); cut, dropped and 500 replies save nothing; cancel saves nothing; retry works; OpenAI, Anthropic and Gemini shapes stream and save; confidence labelled |

## Upgrade from c982a9c saved data
Data generated with the old code: two sets kept every decision, reason, note and the sign-off. A set whose saved quote had been over-redacted by the old bug loads as "damaged evidence" for that one line: its decision and the sign-off are withdrawn, reasons and notes stay. Fails safe; acceptable.

## README limits: judgement
Honest in tone ("not a guarantee", "check the preview", mocked AI only) and the listed gaps (nicknames elsewhere, other people's names, other address forms, unlabelled short numbers) are acceptable for a demo. Not complete: see must-fix 2.

## Low (open, as the Developer said)
Half-typed team invite lost on reload (not re-run); accessible-name mismatches (not re-run); unknown role id page has no h1 (confirmed); 404 has no main landmark (confirmed).

## Regression and gates
Clean clone: lint, tsc, 147/147 unit, build, `npm audit` 0. e2e 54 passed / 4 skipped locally and again against the live URL (includes axe, 44px targets and no sideways scroll, light and dark, 1280 and 360; damaged-data, sign-off, key, print guards). 30/30 JS chunks identical to live. 200 fresh dark landing loads: 0 page errors, 0 light flips. My live scripts: 0 page errors.

## Design review reasons (PASS)
Identity, type and spacing unchanged from the last round; the new streaming box, confidence line and storage warning use the same system with plain, specific copy. Screenshots: `docs/design-review/qa3-{1280,360}-{light,dark}-{1-overview,2-candidates,3-fairness,4-landing}.png`.

## Not verified
Real AI call with a real key, WebKit/Safari, Firefox axe (skipped by the suite), Lighthouse, physical printer, real PDF-extracted resumes, competitor research (not re-checked), secrets: only a pattern scan of the diff since c982a9c (nothing found), full history not re-scanned.

---

# Earlier report (upgraded workspace, commit c982a9c)


Reviewed commit **c982a9c**, live https://talentlens-ai-cy0.pages.dev, checked 2 Dec 2026 by QA & Security Engineer, against PRODUCT-UPGRADE.md (Steps 2 and 3) and DESIGN-BAR.md.

## Verdict: FAIL
## Design review: no generic AI look: PASS

## Must fix (each reproduced)
1. **Blind redaction leaks identity, on screen and to the AI provider (high).** `src/lib/redact.ts`. Live, uploaded .txt, mocked OpenAI request body contained: `+44 7700 900123` (non-breaking spaces), `D.O.B.: 12/03/1990`, `Gender – Female`, `at gmail dot com`. Also leaking through `redact()` + `buildMessages()`:
   - phones with en-dash, non-breaking hyphen, thin space, `030/1234567`, 7-digit `555-0134`
   - `sunflower92 at gmail dot com`, `sunflower92 @ gmail . com`, full-width `＠`
   - `Birth date: …`, `Age – 34`, `34 yrs old`, `Gender | Female`, tab-separated, inline `Leeds | Female | Married | Nationality: …`
   - `(née Lindqvist)`, `Robert (Bobby) Smith`, `Bobby Smith` under a "Curriculum Vitae" line, letter-spaced name, CJK name followed by 先生
   - street address and postcode; `sunny.co` / `sunny.tech`; `'08` on a degree line; `2008 - 2011` on the line under the university
   Fix: before matching, NFKC-normalise and map all `\p{Zs}` to space, `\p{Pd}` to `-`; accept `/` in phones and 7+ digits after Phone/Tel/Mobile; handle spaced and "at … dot" emails; match DOB/age/gender/marital/nationality with any separator and anywhere in a `|` line; strip address/postcode lines; remove bracketed or alternative names near the name (or block adding until the user confirms the preview); carry education context to the next lines. Add each case above as a test. Narrow the landing-page claim to what passes.
2. **Redaction destroys real evidence (medium).** `socket.io` becomes `[contact]`; `Warehouse system 2015 - 2019 (3 sites)` becomes `Warehouse system [contact] sites)`; `Grew revenue 2018-2021 (35%)` becomes `Grew revenue [contact]%)`. Fix: exclude year ranges from the phone rule; require a path or known TLD context for bare domains, with an allow-list for tech names.
3. **A resume with a long line loses its evidence after reload (high).** Paste or upload about 2,900 characters with no line break, screen, reload: 4 matched requirements show "saved evidence … damaged", score 0, any decision withdrawn (`docs/design-review/qa2-bug-long-resume-scores-0.png`). Cause: `score.ts` quotes the whole line; `db.ts result()` rejects quotes over `MAX.quote` (2000). Fix: split lines into sentences, or cut the quote to a real substring under 2000 at screen time; test save + reload.
4. **"Undo" on a draft does nothing but says "Undone" (high).** New role > Clear draft > Undo: title and job ad stay empty (live). Same code path covers "Requirement removed" and "Wording changed" on a new draft. Cause: `actions.ts undoChange strip()` omits `draft` and `candDraft`. Fix: include both; e2e for Clear draft > Undo.
5. **Undo after a later change drops hand-written reason and interview notes (high).** Remove C-02 from ro-1, remove C-03, undo the first: C-02 is not restored, toast says "Undone. Newer changes to the same thing were kept", and after reload C-02's notes and reason are gone. Delete candidate then undo: person returns to the pool, not the role, notes lost. Cause: `applicants` is one all-or-nothing unit. Fix: merge `applicants` per ID (restore the removed one, keep newer changes); if anything cannot be restored, say so and keep its text.
6. **Upload silently replaces a typed or pasted resume (medium).** `app/talent/page.tsx upload()`. Fix: confirm when the box is not empty, or offer Undo.
7. **One-click wording fixes still break sentences (medium).** "We want an Excel guru. He will manage reports." becomes "We want an Excel skilled. they will manage reports." (live). Also "a young, energetic rockstar who" > "a collaborative skilled who", "He is … his reports" > "they is … they reports". The sample ad itself now reads correctly. Fix: whole-phrase replacements; for pronouns and guru/ninja/rockstar show advice without one-click rewrite; keep capitals.
8. **Full or blocked storage fails silently (medium).** With `setItem` throwing, Settings still says "Saved as you type"; work is memory-only. `use-db.ts write()`. Fix: persistent "Not saved in this browser" warning with backup download.
9. **Step 2 AI bar not fully met (medium).** Screening and interview questions use one-shot replies (`completeChat`; no streaming seen in the UI), and results show no confidence. Fix: stream live-mode output and show an honest confidence/strength label, or record an owner-approved waiver. Citations, re-run and edit-then-rerun are present.

## Low
- Half-typed team invite is lost on reload.
- axe `label-content-name-mismatch`: account menu (shows "JE"), command palette button, integration buttons. `/app/role/?id=nope` has no h1; 404 page has no main landmark.
- README says QA.md covers the old page; update after re-QA.

## Passed
- Clean clone (`npm ci --include=dev`): lint, tsc, 62/62 unit, build (19 pages), local e2e 44 passed / 4 skipped (Chromium + Firefox), `npm audit` 0. 30/30 JS chunks byte-identical to live.
- Live: 25 URLs, light and dark, 1280 and 360px: no page errors (only the expected 404), no horizontal overflow, theme applied; axe only the items above.
- Landing: 400 fresh dark loads, 0 page errors (no React #418), 0 flips to light.
- Palette, nav drawer, reset and delete dialogs fit both widths and close on Esc; menus cause no overflow.
- Approvals: undo of delete or archive does not bring a signed-off role back as signed off. Unit tests cover A>B>A.
- AI key: cleared on provider switch and for the next member after sign-out; not in storage or cookies (fake key, mocked provider).
- Saved-data fuzz: 350 random corruptions on the local build, 0 page errors, error screens, NaN/undefined or script execution.
- Workspace name survives reload; reset asks first. XSS strings in name, title and job ad did not run. Secret scan of tree and history: none. CSP and security headers live.
- Print from dark theme is black on white; share link opens names-off; CSV downloads with quoted fields.
- Research: spot-checked Ashby $400/month and PII redaction, Workable $299/$599/$719, Greenhouse Warden AI, Manatal beta/10 criteria: found on the public pages. Vendors non-India. No compliance or unbiased-hiring claim; README states limits.

## Design review reasons (PASS)
Own identity (deep-green and amber tokens, designed dark theme, custom icons and illustration), clear type pairing and scale, consistent spacing with no 360px overflow, labelled sample data and specific copy, no emoji or gradient hero. Motion was tested with reduced motion on; empty-state and motion quality not separately scored. Screenshots: `docs/design-review/qa2-{1280,360}-{light,dark}-{1-overview,2-candidates,3-fairness,4-landing}.png`.

## Not verified
Real provider call (any of the three), Anthropic/Gemini request shapes beyond unit tests, WebKit/Safari, Lighthouse, physical printer, real-world PDF-extracted resumes, remaining competitor claims.

---

# Earlier report (single-page version, commit bc8a669)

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
