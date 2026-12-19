# CodePen 2.0 Browser-Native Parity Matrix

Scope: CodePen 2.0 capabilities evaluated against Runium's browser-native architecture (standalone static web app, no mandatory accounts, no dedicated backend, no remote execution containers). Ratings reflect verified working behavior, not UI presence.

## 1. Browser-Native Capabilities

| Capability | Reference Behavior (CodePen 2.0) | Current Runium Behavior | Completeness | Parity | Usability | Reliability | Verification Evidence | Known Limitations | Priority | Infra Deps |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Editing | Multi-file CodeMirror editing, multi-cursor, preferences, Emmet | CodeMirror 6, multi-selection, Emmet, persistent font/indent/theme/wrap | High | Parity | High | High | `e2e/workspace.spec.ts` | No collaborative cursors | P2 | None |
| Multifile projects | Arbitrary file tree, folders, multiple HTML/CSS/JS files | Virtual FS in Simple & Advanced Dev; folders, rename, delete, move | High | Parity | Medium | High | `e2e/workspace.spec.ts`, `codeStudioFilesystem.test.ts` | Simple Dev currently groups by 3 lang panels with file pickers | P1 | None |
| Compilation | Unified multi-file pipeline with mixed processors | `preparePlaygroundProject` + `compileSandboxProject` (esbuild-wasm) | Partial | Behind | Medium | High | `playgroundPipeline.test.ts`, `codePlaygroundCompiler.test.ts` | Global 3-lang settings still drive some transforms; needs unified processor registry | P0 | None |
| Blocks & processor config | Per-file/project Blocks, auto-detection, ordering, JSON config | Global HTML/CSS/JS selectors + Babel/PostCSS plugin pipelines | Partial | Behind | Medium | High | `playgroundPlugins.test.ts` | No unified Block/Processor registry or per-file auto-detection yet | P0 | None |
| Dependency management | Automatic import discovery, npm search, version locks, import maps | `package.json` + `esm.sh` import maps + `browserPackageLock` | Partial | Behind | Medium | High | `codeStudioBrowserPackages.test.ts`, `codeStudioDependencies.test.ts` | No interactive npm search UI or one-click undeclared import resolution in Simple Dev | P1 | Public npm/CDN |
| Formatting | Prettier / language formatters, format on save | Prettier (`codeStudioFormatting.ts`) + format-on-save in workspace | High | Parity | High | High | `CodeStudioWorkspace.tsx` | Not yet registered as a unified processor | P2 | None |
| Linting | Inline diagnostics for JS/TS/CSS/HTML | TypeScript language service diagnostics + import diagnostics | Partial | Behind | Medium | High | `codeStudioTypeScriptService.test.ts` | No ESLint/Stylelint browser diagnostics yet | P2 | None |
| Framework support | React, Vue, Svelte, Preact, Solid, Lit, SSG | React/JSX/TSX, Vue SFC, Svelte 5 | Partial | Behind | Medium | High | `codeStudioVue.test.ts`, `codeStudioSvelte.test.ts` | Solid/Lit not yet integrated; SSG (Astro/Eleventy) requires Node | P1 | None |
| Project settings | Title, meta, head, viewport, external resources | `PlaygroundConfig` in Simple Dev settings | High | Parity | High | High | `playgroundPipeline.test.ts` | Some settings are global rather than per-entry | P2 | None |
| Preview behavior | Auto/manual, debounce, multi-page, viewport, console, stale-on-error | Auto/manual, debounce, custom dimensions, console, multi-page | Partial | Behind | High | High | `e2e/workspace.spec.ts` | Build failure stops preview instead of preserving last-successful preview with stale badge | P1 | None |
| Generated output | Inspectable HTML/CSS/JS/source maps, copy/download | `CodeStudioCompiledSource` + `CodeStudioBuildOutput` + ZIP export | Partial | Behind | Medium | High | `playgroundClassicExport.test.ts` | No unified virtual build FS inspector for intermediate/per-file artifacts | P1 | None |
| Asset management | Local binary/media assets, previews, inline/portable refs | Local data URLs, `CodeStudioAssetsPanel`, ZIP asset preservation | Partial | Parity | Medium | High | `codeStudioAssets.test.ts`, `playgroundImport.test.ts` | No hosted CDN; bounded by browser storage | P2 | None |
| Project organization | Search, sort, favorites, tags, collections, trash, bulk | IndexedDB v3 per-project records, search, sort, favorites, collection, trash | Partial | Parity | High | High | `e2e/workspace.spec.ts`, `codePlaygroundStorage.ts` | Missing tags, archive, bulk actions, metadata-only index queries | P1 | None |
| Templates | Built-in & custom starter templates | Built-in templates (`blank`, `counter`, etc.) | Partial | Parity | High | High | `codePlaygroundHelpers.ts` | No user-saved custom templates in library | P2 | None |
| History | Snapshots, diffing, restore | `loadProjectSnapshots` / `saveProjectSnapshot` + `CodeStudioDiffReview` | Partial | Behind | Medium | High | `codeStudioDiff.test.ts` | Snapshot UI and named/auto snapshot comparison need maturation | P2 | None |
| Sharing | Portable links, URL artifacts | Deflate-compressed `z1.` share links + ZIP export | High | Parity | High | High | `codeStudioShare.test.ts` | Bounded by 16,000-char URL limit (local-only, no cloud) | P2 | None |
| Embedding | Editable, read-only, results-only embeds, exercises | `CodeStudioEmbed` with theme, initial file, exercise checks | High | Parity | High | High | `e2e/workspace.spec.ts` | Requires serialized URL payload | P2 | None |
| Performance | Fast startup, lazy compilers, incremental rebuilds | Lazy-loaded Sass/Babel/PostCSS/Svelte/Vue + esbuild graph cache | Partial | Parity | High | High | `codePlaygroundCompiler.ts` | Cold-start & large-library metadata loading can be optimized | P1 | None |
| Accessibility | Keyboard navigation, ARIA labels, focus management | ARIA roles/labels, keyboard resizers, high-contrast dark/light themes | Partial | Parity | Medium | High | `CodeStudioPlayground.tsx` | Needs command palette & full keyboard audit | P1 | None |

## 2. Infrastructure-Dependent Capabilities (Explicitly Deferred)

These capabilities require a dedicated backend, persistent cloud storage, or remote execution containers and are out of scope for this browser-native campaign:

| Capability | Reference Behavior (CodePen 2.0) | Runium Status | Reason Deferred |
| --- | --- | --- | --- |
| Publishing & custom domains | Hosted live URLs, custom domains, edge deployment | Static ZIP/HTML export only | Requires hosted web/CDN infrastructure |
| Collaboration | Real-time multiplayer editing, team workspaces | Not implemented | Requires WebSocket/CRDT sync backend |
| Accounts & cloud sync | User profiles, cloud-saved Pens, social feeds/likes | Local IndexedDB only | No mandatory accounts or database |
| Remote Node.js / containers | Arbitrary npm lifecycle scripts, Astro/Eleventy/SSR | Browser-only Web Workers & esm.sh | Requires remote container execution |
| Vibe Code / hosted AI | Hosted AI code generation | Optional local/user-keyed agent only | Explicitly excluded from this campaign |
