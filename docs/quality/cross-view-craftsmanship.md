# Cross-view craftsmanship

## Build identity and scope

| Surface | Observed identity |
| --- | --- |
| Main | `97a3c3149290f194dad1d95e0331eaf6bdd96dfb` |
| Latest stable release | v0.18.0, tag commit `15af7dda5039e3158dc24b30faa060fb57730e11` |
| Vercel | About reported 0.18.0, `3e80c633` with local changes, production, built 2026-12-28 00:53 UTC |
| GitHub Pages | About reported 0.18.0-build.229, `97a3c314`, production, built 2026-12-28 01:39 UTC |
| Owner checkout and candidate | `codex/workbench-vibe-polish`, `24e321d4`, local changes, 0.15.0-dev, development on 127.0.0.1:5174 |

The owner checkout already contained unrelated modifications. The release candidate was isolated on a fresh branch from main and verified on 127.0.0.1:5175. The after screenshots use this integrated candidate. The before screenshots use the owner checkout, which includes other local changes, so comparisons are not a strictly identical revision pair. The deployed builds were inspected separately before integration.

## Autopsy and decisions

The active tab border, activity pseudo-element, conversation pseudo-element and view-specific CSS fills were decorative selection treatments. The shared selected token also carried a purple tint. The header capped project names at 175px. Explorer utilities occupied permanent footer space. The welcome state led with connection setup and its action was left aligned.

The rendered baseline and candidate show the focused alternatives. Neutral selection surfaces retain the view icons' colors and keyboard focus outlines. The header allocates more space to project identity. Explorer utility actions remain in its menu, and selection controls appear while selecting. Simple Dev dividers retain their pointer targets with a one-pixel visual separator. Preview already uses the shared panel toolbar across views. Vibe welcomes the user with a centered heading and a connection action when disconnected. The composer retains model controls when connected. New conversations receive an explicit timestamp; missing legacy timestamps remain unknown.

## Evidence

[Rendered evidence](evidence/cross-view-craftsmanship/) includes before and after Light and Dark captures at 1920, 1440, 1280 and 768 pixels, plus the candidate welcome state. The capture script uses an isolated browser context, the same multi-file fixture, a functioning preview, a TypeScript diagnostic and a populated conversation. It does not modify the owner's browser storage. The fixture has no seeded Git history or pending proposal; proposal review is covered by the focused browser tests.

Run `node scripts/capture-cross-view-craftsmanship.mjs http://127.0.0.1:5174 after` against the candidate. Baselines were captured before the changes. View switching and screenshots include browser automation overhead.

## Independent review

A separate reviewer inspected the deployed Vercel build and the local candidate in both themes. The reviewer confirmed neutral selections and removal of decorative stripes, and identified the small, left-aligned welcome state. The candidate now centers and enlarges the heading and centers its action. The reviewer preferred a second connection action in the composer. The disconnected empty state retains one primary action to avoid duplicate controls.

| View | Reviewer Light | Reviewer Dark | Observation |
| --- | --- | --- | --- |
| Simple Dev | 8/10 | 8/10 | Compact, readable panel chrome |
| Pro Dev | 8/10 | 8/10 | Neutral tree selection and contextual utilities |
| Vibe Code | 7.5/10 | 7.5/10 | Legible conversation and composer; welcome alignment was subsequently adjusted |

These are subjective overall ratings before the final alignment adjustment. The reviewer did not supply criterion-level or baseline scores. The 9.3 target remains unverified. The requested weighting is restraint 20%, alignment 15%, typography 15%, consistency 20%, interaction 15%, accessibility 10%, responsive behavior 5%.

## Verification

TypeScript passed on the integrated branch. Focused integrated Playwright checks passed 6 tests with 2 intentionally skipped. The owner checkout passed 10 tests with 2 skipped, covering Light/Dark selection, contextual Explorer actions, welcome onboarding, conversation review, drafts and narrow layouts. Three focused Vitest files passed 18 tests. Keyboard focus styling and resize hit targets were retained. The tests do not establish exhaustive screen-reader or automated contrast coverage.

[Candidate interaction timings](evidence/cross-view-craftsmanship/candidate-interaction-times.json) record single Playwright wall-clock samples at 1440 × 900. These include actionability and initial loading overhead. The first Simple Dev switch included a cold load. No equivalent baseline interaction benchmark was collected, so performance improvement cannot be inferred. Screenshot capture timings are recorded separately.

## Remaining verification

Production visual verification of the candidate requires integration and deployment. The existing local checkout contains other work, and its branch diverges from main. Preserve those edits when integrating. Full docking, reload and Git durability suites, exhaustive accessibility checks, a comparable baseline performance run and a post-deployment review remain outstanding. No score of 9.3 is claimed.
