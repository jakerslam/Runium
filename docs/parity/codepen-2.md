# CodePen 2.0 Browser-Native Parity Matrix

Last updated at checkpoint `0e8a705` — **61/61 unit test files (270/270 tests)**, `npm run build` passing, and **28/28 Playwright browser acceptance tests** passing (last run on `f6c4840`).

Scope: CodePen 2.0 development environment capabilities evaluated against Runium's local-first, browser-native architecture (standalone static web app, optional Vercel `/api/git` gateway, user-owned GitHub Pages publishing, no mandatory accounts, no dedicated database or remote execution containers). Ratings reflect verified working behavior, not UI presence.

Statuses: `Missing` · `Foundation only` · `Partially integrated` · `Functionally complete` · `Independently verified` · `Competitive parity` · `Exceeds reference` · `Explicitly deferred`.

## 1. Development Environment Capabilities

| Capability | Reference Behavior (CodePen 2.0) | Current Runium Behavior | Status | Verification Evidence | Remaining Gaps | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| Editing | Multi-file CodeMirror editing, multi-cursor, preferences, Emmet | CodeMirror 6, multi-selection, Emmet, persistent font/indent/theme/wrap, runtime theme-aware syntax highlighting (`themeCompartment`), hidden `Tab: Indent` overlay | Competitive parity | `e2e/workspace.spec.ts`, `CodeStudioEditor.tsx` | Keyboard-only audit still open | P2 |
| Multifile projects | Arbitrary file tree, folders, multiple HTML/CSS/JS files | Virtual FS in Simple & Advanced Dev; folders, rename, delete, move | Functionally complete | `e2e/workspace.spec.ts`, `codeStudioFilesystem.test.ts` | Simple Dev progressive multifile ergonomics | P1 |
| Compilation | Unified multi-file pipeline with mixed processors | `preparePlaygroundProject` + `compileSandboxProject` + `VirtualBuildFs` + `createBuildPlan`; cache reuse is identified separately from executed esbuild | Functionally complete | `compiler2.test.ts`, `playgroundPipeline.test.ts`, `codePlaygroundCompiler.test.ts`, `e2e/workspace.spec.ts` | Capture actual per-processor executions, intermediate artifacts, and failed stages; cache attribution fix is local pending deployment | P0 |
| Blocks & processor config | Per-file/project Blocks, auto-detection, ordering, JSON config | `processorRegistry.ts`, `processorDetection.ts`, per-file Babel/PostCSS pipelines, Nunjucks (`nunjucks@3.2.4` with virtual-FS includes), MJML (`mjml-browser@5.4.1`); `filePlugins` synced on move/rename/copy/delete/folder ops | Functionally complete | `compiler2.test.ts`, `playgroundPlugins.test.ts`, `playgroundNunjucks.test.ts` (3/3), `playgroundMjml.test.ts` (1/1), `codeStudioFilesystem.test.ts` (12/12), `e2e/blocks-acceptance.spec.ts` | Node-only plugins deferred | P0 |
| Dependency management | Automatic import discovery, npm search, version locks, import maps | `codeStudioNpmSearch.ts` (AST import discovery) + `esm.sh` import maps + `browserPackageLock` + Node API warnings | Functionally complete | `codeStudioNpmSearch.test.ts`, `codeStudioBrowserPackages.test.ts` | Browser-compatible ESM packages only; no npm lifecycle scripts | P1 |
| Formatting | Prettier / language formatters, format on save | Prettier (`codeStudioFormatting.ts`) + format-on-save in workspace | Functionally complete | `CodeStudioWorkspace.tsx` | Not yet registered as a unified processor Block | P2 |
| Linting & diagnostics | Inline diagnostics for JS/TS/CSS/HTML | AST-based `browserLinter.ts` (TypeScript, PostCSS, DOMParser + line/col) merged into Problems panel + TS language service diagnostics | Partially integrated | `browserLinter.test.ts`, `codeStudioTypeScriptService.test.ts` | No ESLint/Stylelint engine; add reliable E2E Problems-panel navigation & clear-on-fix test | P1 |
| Framework support | React, Vue, Svelte, Preact, Solid, Lit | React/JSX/TSX, Vue SFC, Svelte 5, Preact (`preact@10.27.2`), Lit (`lit@3.2.1`), and Solid (`codeStudioSolid`) with dedicated JSX transform | Competitive parity | `e2e/frameworks-apps.spec.ts`, `e2e/solid.spec.ts`, `codeStudioVue.test.ts`, `codeStudioSvelte.test.ts`, `codePlaygroundCompiler.test.ts` | Core interactive multifile preview & static export verified for all 6 frameworks | P0 |
| Website publishing | Hosted live URLs, redeployment | Atomic Git Data API GitHub Pages publisher (`codeStudioPublish.ts`), source-branch protection, durable project/deployment ownership, `listGitHubRepositories` & `getGitHubPagesStatus` wired into Publish popover UI (`CodeStudioProjectControls.tsx`); nested pages and binary assets | Partially integrated | `codeStudioPublish.test.ts` (9/9), `CodeStudioProjectControls.tsx` | Live disposable-repo Pages verification (externally blocked on authorized repo/token) | P0 |
| Project settings | Title, meta, head, viewport, external resources | `PlaygroundConfig` in Simple Dev settings | Functionally complete | `playgroundPipeline.test.ts` | Some settings remain global rather than per-entry | P2 |
| Preview behavior | Auto/manual, debounce, multi-page, viewport, console, stale-on-error | Auto/manual, debounce, custom dimensions, console, multi-page, stale-preview preservation | Competitive parity | `e2e/workspace.spec.ts` | Cross-origin sandbox limits some inspection | P1 |
| Generated output | Inspectable HTML/CSS/JS/source maps, copy/download | `CodeStudioCompiledSource` (HTML/CSS/JS/Browser doc/Build manifest/source maps) + ZIP export | Functionally complete | `playgroundClassicExport.test.ts`, `compiler2.test.ts` | Actual intermediate per-stage artifacts not yet recorded separately from final outputs | P1 |
| Asset management | Local binary/media assets, previews, inline/portable refs | Local data URLs, `CodeStudioAssetsPanel`, ZIP asset preservation | Functionally complete | `codeStudioAssets.test.ts`, `playgroundImport.test.ts` | GitHub Pages asset publishing parity & browser storage limits | P1 |
| Project organization | Search, sort, favorites, tags, collections, archive, trash, bulk | IndexedDB v3 per-project records, search, sort, favorites, tags, collections, archive/unarchive, trash, bulk actions | Functionally complete | `e2e/workspace.spec.ts`, `codePlaygroundStorage.ts` | Add E2E coverage for bulk archive/restore/trash; metadata-only index queries | P1 |
| Templates | Built-in & custom starter templates | Built-in presets + `codeStudioTemplates.ts` + `Save as template` + `Custom templates` section (`Use`, `Rename`, `Duplicate`, `Delete`) | Functionally complete | `codeStudioTemplates.test.ts`, `e2e/workspace.spec.ts` | Consolidate duplicate `Save as template` button; description editing & update-from-project | P1 |
| History | Snapshots, diffing, restore | `loadProjectSnapshots` / `saveProjectSnapshot` + `CodeStudioDiffReview` | Partially integrated | `codeStudioDiff.test.ts` | Named snapshot descriptions, pre-restore recovery checkpoint UX | P1 |
| Sharing | Portable links, URL artifacts | Deflate-compressed `z1.` share links + ZIP export | Competitive parity | `codeStudioShare.test.ts` | Bounded by 16,000-char URL limit (local-only, no cloud) | P2 |
| Embedding | Editable, read-only, results-only embeds, exercises | `CodeStudioEmbed` with theme, initial file, exercise checks | Competitive parity | `e2e/workspace.spec.ts` | Requires serialized URL payload | P2 |
| UI Polish & Workbench | Clean dark IDE shell, balanced default layout, hairline dividers | Unified `--rn-*` dark tokens, `darkHighlightStyle` + runtime theme switching, `3px` dividers with `11px` hit area, hidden `Tab: Indent` overlay | Partially integrated | `a8237d1`, `4d8ae07`, `e2e/workspace.spec.ts` | Advanced Dev default Dockview proportions, header consolidation, multi-viewport screenshot baseline | P1 |
| Accessibility | Keyboard navigation, ARIA labels, focus management | ARIA roles/labels, keyboard resizers, high-contrast dark/light themes | Partially integrated | `CodeStudioPlayground.tsx` | Full keyboard-only audit & dialog focus restoration | P1 |

## 2. Explicitly Deferred Capabilities

These capabilities require dedicated multi-tenant backend infrastructure, managed hosting, or belong to later campaigns:

| Capability | Reference Behavior (CodePen 2.0) | Runium Status | Reason Deferred |
| --- | --- | --- | --- |
| Social networking & feeds | Public discovery feeds, likes, followers, comments | Not implemented | Out of scope for development environment parity |
| Runium-funded unlimited hosting | Unlimited managed hosting & custom domains | User-owned GitHub Pages only | Avoids recurring hosting liability |
| Collaboration | Real-time multiplayer editing, team workspaces | Not implemented | Requires WebSocket/CRDT sync backend |
| Accounts & cloud sync | User profiles, cloud-saved Pens | Local IndexedDB only | No mandatory accounts or database |
| Remote Node.js / containers | Arbitrary npm lifecycle scripts, Astro/Eleventy/SSR | Browser-only Web Workers & `esm.sh` | Requires remote container execution |
| Vibe Code & local AI autocomplete | AI code generation & ghost-text completion | Not implemented | Scheduled as the immediate post-parity campaign |

## Latest verification

- `818a56b` passed GitHub Pages and release CI. Vercel reports production deployment `dpl_BqPEJ3XLpf4Ko57hMEDwWhB973r7` as `READY` for that exact SHA. An authenticated Vercel fetch returned the Runium HTML with HTTP 200.
- An unauthenticated Chromium smoke test was redirected to Vercel login. Hosted UI behavior remains unverified behind deployment protection; a successful `READY` state or HTML fetch is not a substitute.
- Local Solid, Preact, and Lit multifile examples passed interactive preview and generated static HTML browser tests. This does not yet establish incremental editing, error recovery, or hosted publication for those frameworks.
- Local compiler and publisher regression tests passed after the pending changes. No authorized disposable repository has been used for a live Pages publication, so website publishing remains partial.
