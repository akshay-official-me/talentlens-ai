# PROGRESS: talentlens-ai (demo #5)
**QA status: redesign ("evidence sheet") shipped 5 Dec 2026, awaiting Design QA. QA.md results predate it.**
Done: upgraded to a multi-page workspace (landing, sign-in, overview, roles, role tabs, pool, queue, wording check, analytics, activity, team, integrations, billing, settings, share page). research/COMPETITORS.md, README.
Live: https://talentlens-ai-cy0.pages.dev (Pages project talentlens-ai, branch main). talentlens-ai.pages.dev is NOT ours.
QA rounds: 9 must-fixes, 2 blockers, then third-round must-fix 1-3 (half-hidden numbers, erased work text, labelled details) done. Final bounded round: every AI send is now preview, edit, explicit confirm.
Gates (local, 5 Dec 2026, redesign): lint, tsc, 315 unit, build, e2e 64 passed / 4 skipped (Firefox axe), npm audit 0.
Live check: see the redesign commit's CI run; earlier live check was 2 Dec 2026 on the old design (8bc4c9c).
Decisions: browser-only (localStorage "talentlens:v2"); BYOK key in memory only; instructions shown but fixed, message editable; edits kept in `outbox`, set aside (never reused or dropped silently) when inputs change; quotes from edited text must be resume words in order; redaction leans to leaving doubtful text for the reviewer.
Next: Design QA score. Open QA lows: half-typed team invite lost on reload; axe label-content-name-mismatch (account menu, palette, integration buttons); unknown role id page has no h1; 404 has no main landmark.
Unverified: real AI provider call with a real key; Firefox axe; WebKit; Lighthouse; physical printing (print checked by emulation); redaction on real-world resume formats.
7 Dec: preventive dark-mode fix (as FlowPilot 85abe5d): theme script at top of <body>, ThemeKeeper re-applies the saved theme in plain code (CSP forbids eval); e2e now serves out/ with public/_headers (e2e/serve.mjs) and e2e/theme.spec.ts guards it.
