# Runium Developer Experience Dogfood Evidence

Campaign-specific evidence for the returning-developer and project continuity work. This record is intentionally separate from `docs/ux-playtest-campaign.md`, which is parallel campaign work and remains unchanged.

## Vibe Code and controls campaign

The follow-up campaign added a third project-linked Vibe Code view, a server-side OpenAI streaming gateway, structured project proposals, project-scoped conversation history, and narrow-screen workspace fixes. Work was done on isolated branch `codex/vibe-professional-controls`.

- The rendered Vibe flow covers provider configuration failure, transient retry, streaming, stop/cancel, file write, stale edit protection, rename, delete, dependency addition, snapshot-before-accept, conversation archive/restore, and return to the shared project editor/preview.
- The window stress run exercised **50 view switches, 30 panel resizes, 30 menu open/Escape cycles, and 20 maximize/restore cycles**. Latest recorded view-switch latency: **43 ms p50, 56 ms p95** for the Playwright click plus active-state assertion.
- The Dockview follow-up exercised **20 real tab drags** between the Editor and diagnostics groups. Each landing was checked; Explorer and Preview remained available and there were **0 page errors**. The default low-contrast overlay was changed to a blue border/fill after independent review. The drag-in-progress capture shows the center-drop overlay before release. Latest full-suite drop latency was **214 ms p50, 227 ms p95**. Screenshots show before, drag-in-progress, intermediate, and after states.
- Independent review prompted fixes for mobile header overlap, discoverability of conversation history, no-retry guidance for missing server configuration, keyboard splitter values, and preview iframe sizing. Follow-up geometry checks then caught the conversation composer extending 23px below its 390px panel. A mobile header grid fix now keeps the history selector and New button inline; the exact replay confirms the composer bounds fit inside the chat panel. Latest screenshot: [`vibe-mobile-after.png`](design/evidence/vibe-mobile-after.png). Other evidence and findings are in [`docs/design/evidence`](design/evidence/) and [`docs/quality/interaction-audit.md`](quality/interaction-audit.md).
- Final checks on the rebased tree: **282 unit tests passed**, **64 browser tests passed with 1 skipped**, typecheck passed, and the production build passed. The focused Dockview replay also passed after adding the active drop-zone capture. CI for the latest pushed commit is still running. A live OpenAI request could not be verified because no `OPENAI_API_KEY` server secret was present. The deployed Vibe gateway therefore reports a configuration error until the secret is set.
- The API key is read only by the server function and is never requested in the browser. OpenAI's [key safety guidance](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety) says not to expose keys in browser clients.

Remaining: nested Dockview edge-indicator splits, editor tab reordering across multiple groups, exhaustive inspection of every existing control state and submenu, broader panel persistence/memory sampling, and live-provider verification after a server credential is configured. Separate Simple/Advanced mobile findings from the independent review remain unresolved where not replayed in the current local build. The attached interactive-controls audit calls for a broad systematic state-by-state inspection; the current harness covers major paths and stress sequences but does not claim exhaustive coverage of every menu, tooltip, pointer state, or workspace arrangement.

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

## Final release-candidate dogfood — 2026-12-21

The latest campaign replay used visible Runium workflows for a single-page responsive frontend, an existing multi-file React/TypeScript project, a deterministic Vibe Code MarketDemand proposal, and the Runium source project. The full development E2E suite passed **92 tests** with **1 credential-gated GitHub integration test skipped**. Vitest passed **312/312** tests and TypeScript checking passed.

| Workflow | User work exercised | Evidence and limitation |
| --- | --- | --- |
| Simple Dev | Created and edited a landing project, ran its live preview, saved it, and exported the project archive. | `e2e/dogfood-campaign.spec.ts`; the production preview is still its own gate. |
| Advanced Dev maintenance | Reopened a React/TypeScript project, added a dependency and source files, reorganized modules, fixed a diagnostic, compared/recovered history, and backed up/reimported the workspace. | `e2e/returning-developer-maintenance.spec.ts`; uses the browser-local project model. |
| Vibe Code | Built and reviewed a useful MarketDemand utility through deterministic streaming, accepted a project proposal, and checked context, review and narrow-screen geometry. | `e2e/dogfood-campaign.spec.ts`; the live provider is not configured. |
| Runium in Runium | Imported Runium source, edited a file in the visible IDE and saved the local project. | `e2e/runium-in-runium.spec.ts`; the entire monorepo preview remains blocked by the 2 MiB source limit and unresolved browser dependencies. |
| Shared workspace interactions | Replayed all nine activity destinations, twenty nested splits, docking and reordering, the 520px Terminal width/restore path, mobile pane selection, and cross-view state. | `e2e/shared-sidebar-navigation.spec.ts`, `e2e/window-management.spec.ts`, `e2e/terminal-quality.spec.ts`, and `e2e/product-identity.spec.ts`. |

The final development measurements are single-run diagnostic samples rather than competitor timing claims: 50 view switches were 39ms p50 / 66ms p95; 20 docking actions were 215ms p50 / 224ms p95; 20 nested splits were 98ms p50 / 113ms p95. A 2,000-line clipboard paste became visible in 32ms, with 21.5ms in the paste handler and 26.4ms to next paint. Startup and local production-preview transfer measurements are recorded in `docs/quality/developer-experience.md`.

The Project Options popup opens left of its trigger, and Vibe Code's Model control is a standard native dropdown. A local import/preflight confirmed root and nested pages plus a binary image in Runium's own preview. Live GitHub Pages publication remains pending fresh GitHub authorization; no remote deployment commit was created during the stopped attempt. See `docs/quality/production-verification.md`.
