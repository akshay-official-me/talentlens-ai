# PROGRESS: talentlens-ai (demo #5)
**QA status: NOT PASSED (final verdict FAIL at 8a386ee, 2 Dec 2026): birth years such as "Born in New York, 1990" reach the AI request. Do not present as finished. Fix is at the top of QA.md; needs ULTRON approval.**
Done: upgraded to a multi-page workspace (landing, sign-in, overview, roles, role tabs, pool, queue, wording check, analytics, activity, team, integrations, billing, settings, share page). research/COMPETITORS.md, README.
Live: https://talentlens-ai-cy0.pages.dev (Pages project talentlens-ai, branch main). talentlens-ai.pages.dev is NOT ours.
QA rounds: 9 must-fixes, 2 blockers, then third-round must-fix 1-3 (half-hidden numbers, erased work text, labelled details) done. Final bounded round: every AI send is now preview, edit, explicit confirm.
Gates (local, 2 Dec 2026): lint, tsc, 305 unit, build, e2e 64 passed / 4 skipped (Firefox axe), npm audit 0.
Live check (2 Dec 2026, 0894611): e2e 64 passed / 4 skipped against the live URL; QA third-round lines checked in the live preview and a mocked request; 400 fresh landing loads, 0 hydration errors.
Decisions: browser-only (localStorage "talentlens:v2"); BYOK key in memory only; instructions shown but fixed, message editable; edits kept in `outbox`, set aside (never reused or dropped silently) when inputs change; quotes from edited text must be resume words in order; redaction leans to leaving doubtful text for the reviewer.
Next: no further fix round. Open QA lows: half-typed team invite lost on reload; axe label-content-name-mismatch (account menu, palette, integration buttons); unknown role id page has no h1; 404 has no main landmark.
Unverified: real AI provider call with a real key; Firefox axe; WebKit; Lighthouse; physical printing (print checked by emulation); redaction on real-world resume formats.
