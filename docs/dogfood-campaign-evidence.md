# Runium Developer Experience Dogfood Evidence

Campaign-specific evidence for the returning-developer and project continuity work. This record is intentionally separate from `docs/ux-playtest-campaign.md`, which is parallel campaign work and remains unchanged.

## Verified workflows

- **Responsive landing page:** created a disposable project through the UI, loaded the template, edited and saved it, switched to Advanced Dev, and downloaded a Source ZIP. The export filename had a `.zip` extension and the preview remained unchanged after a comment-only edit.
- **Interactive JavaScript recovery:** exercised the starter interaction, introduced a runtime exception, confirmed it appeared in Problems, repaired the source, ran successfully, saved, and reloaded with both the edited source and recovered preview intact.
- **Returning React + TypeScript project:** loaded the framework template, created a TypeScript module and SVG asset through Explorer, imported both from `App.tsx`, ran the app, and confirmed the Problems panel reported no issues. After save and reload, the selected module reopened and the preview, local asset, and module-backed list remained present.

The returning-project path exposed a real diagnostics defect: project import analysis treated `?url`/`?raw` suffixes as part of the asset filename and indexed only source files. The resolver now removes query/hash suffixes for local path lookup, includes project assets in that lookup, and limits named-export validation to source modules. Regression tests cover successful query-qualified asset resolution and still report missing assets.

## Measurements

- Dogfood suite: **3/3 passed** in repeated runs; observed complete-suite wall times were **10.8 s** and **12.3 s** in the local run environment. The latest after-fix run completed in 12.3 s.
- Full browser suite: **46 passed, 1 skipped** in 56.3 s. The skipped test is the credential-gated real GitHub remote workflow; no live remote write was attempted.
- Unit suite: **276 tests passed across 63 files**.
- TypeScript typecheck: passed.
- Production build: passed.
- The dogfood paths exercise roughly **12, 8, and 16 counted user actions**, respectively; these counts are scenario instrumentation, not a usability study or universal task-time claim.

## UX observations

- New Explorer files immediately become editable without a second file-selection action.
- Project reopen restores the last-selected file and its current source while preserving the prior running preview.
- The same workspace supports a small single-file edit and a multifile React project with a TypeScript module and local SVG asset.
- The landing flow requires Project Options before template selection, so there is still some setup friction for first-time users.
- The Advanced Dev screenshot is evidence of a functioning editing workspace, not a completed screen-reader or cross-device visual audit. Existing keyboard navigation coverage passed as part of the browser suite; dedicated assistive-technology testing remains outstanding.

## Screenshots

The Playwright test emits checkpoints in ignored `test-results/` for the created/formatted/replayed landing project, JavaScript error/recovery, and React project before edit, before reload, and after reload. These are generated artifacts rather than committed product assets.

## Limits and follow-up

- Actual GitHub clone/pull/push verification remains unverified because this campaign has no designated disposable remote and the real Git E2E test is credential-gated. The test was skipped rather than represented as successful.
- The isolated branch push did not deploy by itself. PR #1 was subsequently merged as `f9110db08cce976442166bf4eaa0411e0a0c4065`; main-branch release and Pages workflows both succeeded. The production site `https://runium.vercel.app` returned HTTP 200 after merge, and the served workspace bundle contained the new project-import diagnostic implementation.
- The parallel `docs/ux-playtest-campaign.md` evidence remains preserved and unchanged. This file records the later developer-workflow dogfood cycle; use both records when synthesizing campaign-wide findings rather than replacing either evidence set.
- The production build reports existing large-chunk and mixed static/dynamic import warnings. This campaign does not alter compiler chunking or claim those warnings are resolved.
- Remaining dogfood work should prioritize an authorized disposable Git repository, then a dedicated keyboard/screen-reader pass and mobile viewport captures.
