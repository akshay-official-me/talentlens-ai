# PROGRESS: talentlens-ai (demo #5)
Done: upgraded to a multi-page workspace (landing, sign-in, overview, roles, role tabs, pool, queue, wording check, analytics, activity, team, integrations, billing, settings, share page). research/COMPETITORS.md, README.
Live: https://talentlens-ai-cy0.pages.dev (Pages project talentlens-ai, branch main). talentlens-ai.pages.dev is NOT ours.
QA rounds: 9 must-fixes on c982a9c, then 2 on 2389ee5 (photo rule; label, handle, domain and personal-detail classes) done; exact outgoing AI text shown.
Gates (local, 2 Dec 2026): lint, tsc, 236 unit, build, e2e 56 passed / 4 skipped (Firefox axe), npm audit 0.
Live check (2 Dec 2026, 47ca168): e2e 56 passed / 4 skipped against the live URL; QA repros re-run on the live preview and a mocked provider request; 400 fresh landing loads, 0 hydration errors.
Decisions: browser-only (localStorage "talentlens:v2"); BYOK key in memory only; decisions tied to a fingerprint of content and score; landing is a client page (avoids React #418); font variables sit on <html>.
Next: independent re-test of the two blockers. Open QA lows: half-typed team invite lost on reload; axe label-content-name-mismatch (account menu, palette, integration buttons); unknown role id page has no h1; 404 has no main landmark.
Unverified: real AI provider call with a real key; Firefox axe; WebKit; Lighthouse; physical printing (print checked by emulation); redaction on real-world resume formats.
