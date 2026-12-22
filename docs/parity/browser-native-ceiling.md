# Runium browser-native product and engineering ceiling

**Audit date:** 2026-12-22
**Baseline:** `main` at `917d5a814377d73f41efbcd8b5783343055000e7` (PR #33)
**Application:** [runium.vercel.app](https://runium.vercel.app/)
**Scope:** Practical CodePen 2.0 parity without Runium-operated persistent application infrastructure. This report is not a claim of absolute technical or hosted-service parity.

## Finding

Runium has reached a practical product and engineering ceiling for its chosen browser-native architecture after the contained Website Starter and sitemap gap in this audit is released. The core loop—local project creation, editing, browser compilation, isolated preview, diagnostics, recovery, sharing/export and user-owned publication—is implementable in the existing product and has substantial browser workflow coverage. Further broad compiler compatibility is technically possible, but the remaining configuration and runtime cases require ongoing Node-compatible execution, not a small browser editor improvement. Hosted identity, community, synchronized collaboration, cross-device preview and managed assets are different services and product decisions.

The answer to “Has Runium become as capable as it reasonably can be relative to CodePen 2.0 without adding substantial server infrastructure?” is **yes for a standalone local-first development product's core authoring and preview workflows; no for full CodePen service parity or arbitrary hosted build configurations**. “Yes” is bounded by the inventory below. CodePen's public 2.0 docs describe a full file system, processor Blocks, build diagnostics, managed packages, hosted deployment, versions, collaboration and AI. The core capabilities can be compared; their account, hosting, plan, social and collaboration guarantees cannot be represented as equivalent local features.

This conclusion is based on source and test review, one local release baseline, public vendor docs, and the scoped live Vercel evidence cited below. An authenticated task-time CodePen comparison, live model session, physical-device touch review and assistive-technology review were not completed. No claim is made that a product stops improving or that all users are satisfied.

## Classification key

1. **Equivalent browser-native** — comparable task in Runium's local browser scope.
2. **Runium advantage** — an additional or less restricted local capability; not necessarily a better hosted service.
3. **Partial** — useful implementation, with a material workflow or coverage boundary.
4. **Practical local gap** — a contained browser-native improvement is justified; tracked and implemented below.
5. **Not economic now** — possible, but benefit does not justify download, maintenance or integration cost without user evidence.
6. **Infrastructure-dependent parity** — an equivalent service would require operated identity, storage, compute, bandwidth, coordination or deployment infrastructure. A user-owned service can be an alternative, but is not hosted Runium parity.
7. **Unverified** — adequate evidence is missing.

## Capability inventory

The comparison is about useful outcomes. A CodePen server implementation is not, by itself, evidence that an equivalent browser-local implementation is impossible.

| Area | Capability | Runium status | Evidence / boundary |
| --- | --- | --- | --- |
| Editing | HTML, CSS and JavaScript source/preview loop | 1 | CodeMirror 6, source files and live or manual preview; Simple Dev maintains this as the lightweight path. |
| Editing | Multi-file and folders | 1/2 | Project file tree, groups, source ZIP and binary assets; local projects are not subject to a CodePen account tier, with explicit Runium archive and asset limits. |
| Editing | Syntax highlighting, bracket/selection tools, multiple cursors and editor preferences | 1 | CodeMirror language packages, multi-selection, project settings and editor-craftsmanship coverage. Theme and preference breadth is smaller than a mature hosted editor's settings surface. |
| Editing | Emmet and snippets | 1/3 | Browser-local Emmet expansion is present; arbitrary user-defined snippet libraries are not a full CodePen/VS Code-style catalog. |
| Editing | Search/replace, Quick Open, keyboard shortcuts and file navigation | 1 | Workspace search, command palette, Quick Open, editor commands and keyboard workflows. |
| Editing | Context-aware HTML/CSS/JS/TS completion and imports | 3 | Browser-safe completions, TypeScript language service, and package search/import flow exist. Coverage is not equivalent to a complete language server or extension ecosystem. |
| Editing | Project-wide symbols, references, rename, error navigation and quick fixes | 3 | TypeScript service supports symbols, references and rename queries; supported diagnostics navigate to source. Fix providers and language coverage are selective. |
| Editing | Formatting | 1/3 | Prettier and selected language formatters run locally; config is deliberately bounded and semantic corrections remain reviewable. |
| Compilation | Processor Blocks / extension-detected transformations | 3 | Maintained browser packages cover common HTML, CSS, JS/TS and framework workflows, plus ordered configurable browser-safe pipelines. CodePen's hosted Blocks catalog and future additions are broader. |
| Compilation | HTML preprocessors | 3 | Markdown, Pug and Nunjucks-style browser processing are available in selected paths. Not all CodePen templates, plugins or config files are supported. |
| Compilation | CSS preprocessors and stages | 3 | Sass, Less, Stylus and selected PostCSS pipelines are browser-compatible. Nested imports/configuration and arbitrary Node plugins have defined limits. |
| Compilation | JavaScript, TypeScript, JSX and frameworks | 3 | esbuild-wasm, Babel and browser framework compilers cover representative projects. Native modules, lifecycle scripts and server frameworks are not emulated. |
| Compilation | Processor selection/configuration and multiple stages | 3 | File extensions and declarative project settings support ordered stages. Executable config modules, general Node plugins and the complete Blocks ecosystem remain outside the contract. |
| Compilation | Source maps and diagnostics | 3 | Build map output and diagnostics are present for supported processors. Tailwind maps authored CSS, but candidate class tokens do not have exact source offsets; framework/compiler diagnostics vary. |
| Compilation | Generated output inspection and reproducible export | 1/3 | Compiled source, build manifest, source ZIP and build ZIP exist. Reproducibility is bounded by pinned browser package references and external CDNs. |
| Dependencies | Package search, versioned browser ESM and import maps | 3 | `esm.sh` resolution and browser import maps support packages that publish browser-compatible ESM. Package exports, peer graphs, types and subpaths work only to the implemented resolver's tested limits. |
| Dependencies | Nested/conflicting versions, peers, package CSS, dynamic imports, offline/failure recovery | 3/5 | Direct/peer metadata and diagnostics exist, but a flat browser graph is not npm's nested installation model. CDN/cache alternatives add availability and trust dependencies; no outage evidence justifies replacing the current small resolver. |
| Preview | Live/manual update, refresh, console, sizing, paths and error recovery | 1 | Sandboxed preview, path navigation, console, viewport presets, stale-preview preservation and stop/run state are covered by UI tests. It is not an OS process sandbox. |
| Preview | Detached preview and browser-local synchronization | 3 | Same-origin windows reconnect via project-scoped BroadcastChannel. It cannot provide cross-device Live View. |
| Lifecycle | Templates, organization, history, recovery and fork | 1/2 | Local project library, snapshots, trash, custom templates, local backup and forks. They work without account creation, but stay in the browser profile. |
| Lifecycle | Website metadata, robots, favicon, manifest, 404 and confirmed-URL sitemap | 4 | Website Starter and non-destructive sitemap creation are added by this audit. Validate in candidate and release workflows before treating as production complete. |
| Lifecycle | Assets and import/export | 1/3 | Local binary assets, ZIP import conflict recovery, source/build ZIP and project publication are implemented; dynamic asset references and a managed, shared CDN are different capabilities. |
| Lifecycle | Portable sharing and embedding | 1/3 | Compressed snapshots and read-only/editable/result/source embeds share a point-in-time copy. They do not synchronize, authorize access or host a durable project URL. |
| Lifecycle | Publishing | 3 | Static artifacts publish to user-owned GitHub Pages and are checked against provider status. CodePen-hosted deployments and custom domains are not equivalent. |
| AI | BYOK model settings, context, streamed proposals, review and recovery | 3/7 | OpenAI and Ollama Cloud connection paths and deterministic proposal fixtures exist. Live generation, provider reliability and real response latency were not verified in this audit without a user-authorized provider session. |
| Hosted | Account sync, user profiles, social discovery/comments and access control | 6 | Not present by design. Portable links and local project names are not access control or social discovery. |
| Hosted | Real-time collaboration and cross-device synchronization | 6 | Local tabs/windows can coordinate; reliable identity, remote project storage, conflict resolution and privacy guarantees need service infrastructure. WebRTC still needs rendezvous, safety and offline semantics to be a dependable replacement. |
| Hosted | Managed reusable asset hosting, CDN, deployment URLs and custom domains | 6 | User-owned Pages and local files are useful alternatives; a Runium service adds storage, bandwidth, abuse and operations commitments. |
| Hosted | Public editor access and authenticated CodePen comparison | 7 | Public docs were reviewed. Fresh signed-in editor interaction previously returned HTTP 403; access controls were not bypassed. |

Official CodePen references reviewed: [2.0 Blocks](https://blog.codepen.io/docs/pens/blocks/), [inline Block processing](https://blog.codepen.io/docs/pens/blocks/inline-block-processing/), [builds](https://blog.codepen.io/docs/pens/builds/), [build diagnostics](https://blog.codepen.io/docs/pens/builds/diagnostics/), [files and plan limits](https://blog.codepen.io/docs/pens/files/), [packages](https://blog.codepen.io/docs/pens/packages/), [editor settings](https://blog.codepen.io/docs/pens/settings/), [Pens and hosted features](https://blog.codepen.io/docs/pens/), [AI](https://blog.codepen.io/docs/pens/codepen-ai/), and [export](https://blog.codepen.io/docs/pens/exporting/). The public docs were checked 2026-12-22. They describe vendor functionality, not independent reliability measurements.

## Browser-native opportunity tournament

The baseline is **do nothing**: keep IndexedDB, browser workers/WASM, bounded processors, current package resolution, and ZIP escape hatches. Only adopt another mechanism when a measured user workflow improves enough to outweigh download size, memory, failure modes and maintenance.

| Candidate | Benefit / competitive relevance | Compatibility, cost and risk | Decision |
| --- | --- | --- | --- |
| WebAssembly processors already in use | Enables credible local TypeScript/JS/JSX, CSS, Sass and related compilation without a server. | Portable but adds multi-megabyte cold assets, worker/WASM memory, startup cost and browser-version testing. Current build evidence shows multi-megabyte lazy assets and warnings; broadening the processor set compounds that cost. | Keep the current vetted set. Add a processor only for repeated user demand, with cold-load and memory evidence. |
| More compiler WASM (Babel/Lightning CSS/Prettier/formatters) | Could close processor and formatting differences with CodePen Blocks. | Mature upstream projects do not automatically make their full Node package graph browser-ready. Plugins, filesystem assumptions, native bindings, source maps and config must be verified. Download and maintenance multiply across languages. | Existing implementations cover common workflows. No general Node emulation and no speculative catalog expansion. |
| Web Workers | Prevents supported compilation, TypeScript service and analysis from blocking the main thread. | Browser-native, but worker lifecycle, cancellation, duplicate instances and WASM memory are additional resource costs. | Already used where useful; measure workers and WASM separately before refactoring. |
| IndexedDB plus storage estimate/persistence request | Durable project metadata/assets without accounts; user-visible quota awareness and persistence request. | Browser quotas and eviction still vary. Persistence is a browser decision, not backup. Export remains necessary. | Keep current design. No observed quota incident justifies migrating projects. |
| OPFS | Could provide efficient large-file writes and worker-only synchronous file access. | Origin-private and quota-bound; opaque to the user, secure-context and browser support details matter. It introduces another data store, migration, cleanup and recovery logic while ZIP/IndexedDB already handle evidenced workloads. | Defer until large-asset or snapshot telemetry demonstrates an IndexedDB bottleneck. Do not describe OPFS as a user backup. |
| File System Access API / directory handles | Local directory connection can provide a familiar escape hatch and direct file interoperability. | User permission is explicit and browser-dependent; handles can expire, permission may be revoked, and conflicts must be resolved. This exists in a bounded connect/import/save workflow. | Keep as optional. ZIP stays the portable fallback; no background sync promise. |
| Browser ESM CDNs / alternative import-map resolvers | A broader package graph could improve React and package workflows. | Each CDN is an external service with availability, CORS, transform, integrity, export-map and privacy differences. Multiple fallback resolvers make debugging nondeterministic; offline cannot fetch uncached packages. | Keep the small explicit resolver and actionable failures. Add a backend-free cache only after measured repeat use and a cache invalidation/integrity design. |
| Service Worker and Cache Storage | Could cache the app shell or processor assets for offline reload. | Caching large, changing compiler bundles consumes quota and introduces version invalidation, stale-worker and privacy surprises. It cannot make arbitrary CDN packages or remote Git work offline. | No current offline reliability evidence; defer. A static PWA alone would not close CodePen hosting parity. |
| BroadcastChannel | Allows tabs and same-origin detached previews to coordinate without a server. | Same-origin and same-browser profile only; no durable remote sync or multi-user conflict authority. | Already used for detached preview. Do not widen its contract into cross-device collaboration. |
| Browser TypeScript service and maintained editor packages | Delivers deterministic completion, symbols, references and rename; improves language feedback without provider connectivity. | Large TypeScript runtime and partial extension/language coverage; can require lazy loading and worker lifecycle discipline. | Existing integration is the useful middle ground. No VS Code extension host or bundled local AI completion model. |
| WebGPU / small local inference | Potential private/no-network suggestions. | Model downloads and RAM/VRAM demands vary widely, model quality and cold start are unverified, and a local model adds app complexity. | Explicitly do nothing without a benchmarked user need and distribution decision. Vibe remains optional BYOK. |
| WebRTC peer sharing | Could make temporary multi-user preview possible without a project database. | NAT traversal, signaling, identity, peer trust, disconnects, conflict policy, abuse and support remain. “Peer-to-peer” does not remove operational work. | Defer; it does not economically replace a reliable collaboration service. |

### Compiler ceiling

The practical next step is not copying CodePen's Blocks inventory one package at a time. Runium's existing compiler uses browser-compatible processors and package resolution, declarative configuration, build diagnostics, source maps and graph reuse. Candidate add-ons should be scored on: maintained upstream, browser entry point/WASM, compressed cold payload, worker safety, memory under representative projects, source-map quality, deterministic config, project export behavior, security review and regression tests. User reports should establish frequency.

Supported configurations must remain explicit: no arbitrary Node execution, npm lifecycle scripts, native addons, server processes, unrestricted config imports or VS Code extension host. Executable configurations would be a new security and compatibility product, not a parity patch. A source project can still be exported and opened in the user's conventional toolchain.

### Dependency ceiling

The current architecture resolves browser-usable ESM through a declared package/import-map graph and surfaces errors for missing declarations and incompatibilities. This can be improved locally around specific observed package-export, type or CDN failures. It cannot promise npm's full installation algorithm while preserving a single flat import map. A second CDN, custom registry or embedded package service would add privacy, provenance and availability obligations. No Runium-owned package server is justified by the current dogfood evidence.

### Storage and recovery ceiling

Runium already shows storage estimates and persistence status, lets a user request browser persistence where available, stores projects locally, recovers in-browser snapshots and imports/exports portable ZIPs. These mechanisms reduce accidental-loss risk but cannot guarantee indefinite retention. OPFS does not remove browser eviction, and automatic directory synchronization raises permissions and overwrite risks. Keep the user warning accurate and retain export as the reliable user-controlled copy. Adopt storage migration only after measured limits or corruption reports.

### Sharing and preview ceiling

A compressed project link is a static snapshot; a detached preview is a local live session; a GitHub Pages publication is a user-hosted static application; an embed is a bounded snapshot view. These labels must stay distinct. The strongest no-Runium-server routes—ZIP, user-owned Git, Pages, static embeds and same-origin BroadcastChannel—are already present. Durable remote editing, public browsing, permissions and cross-device live previews require either a dependable user-owned service integration or new Runium infrastructure.

## Website Essentials closure

The baseline had a linked Vanilla HTML starter but no contained website publishing starter. This audit adds a separate **Website starter**, leaving both Vanilla and blank project options intact. It includes editable `index.html`, linked `style.css` and `script.js`, `public/robots.txt`, `public/favicon.svg`, `public/manifest.webmanifest` and a custom `404.html`. `sitemap.xml` is intentionally absent until a user supplies a confirmed HTTPS deployment URL. The Create sitemap action excludes `404.html`, honors a GitHub Pages path prefix, and refuses to overwrite an existing root or public sitemap.

`public/` is the existing explicit static-file contract for publication. The source ZIP preserves every source path. Build export copies `public/` resources into `dist/` and includes authored source. GitHub Pages publication already includes `public/` resources. The website workflow regression checks those paths; no domain is invented and no current project file is replaced. Candidate test and production evidence is recorded in release verification after CI and deployment.

## Performance, accessibility and limits

The existing local production-preview samples report 427.7–477.3 ms cold UI-ready, 354.6–367.8 ms warm reload, 47 ms view-switch median, 45.8–48.1 ms Quick Open, and 884.6–889.6 ms for a 2,000-line paste through visible preview. They are two one-session Chromium samples with Playwright overhead; they are not device guarantees. Page heap was 27.6 MB in both runs, excluding WASM and worker memory. Existing acceptance also repeated view changes, resize, menu, maximize/restore and docking. Current build still emits large lazy compiler/WASM chunks. Do not infer long-session stability from a short heap sample.

Automated axe and keyboard acceptance cover selected app surfaces. The responsive browser suite emulates viewports, not physical touch hardware or a screen reader. No manual assistive-technology certification is claimed. The preview sandbox is not an OS process boundary and a synchronous infinite loop is not reliably interruptible. Imported/untrusted source should be treated as executable browser code.

## Release baseline and maintenance transition

At the `917d5a8` baseline, PR #33 merged the Vibe Code workflow/provider setup. Its CI record reports 331 unit tests across 74 files, TypeScript checking and production build passing, 106 browser tests passing with one credential-gated test skipped, and zero production dependency advisories. The merged main release workflow is [run 51104701236](https://github.com/jakerslam/Runium/actions/runs/51104701236); GitHub reports Vercel deployment [6p1qxSH9NXRscmBd1ZeKFgZYAhyL](https://vercel.com/jakerslam-3033/runium/6p1qxSH9NXRscmBd1ZeKFgZYAhyL) as successful. Candidate verification adds 334 passing unit tests across 75 files, a passing typecheck/build and production audit, and 107 passing browser tests with one credential-gated skip; the Website Starter UI flow passed 1/1. Its workflow measurements and the exact release boundary are in [production verification](../quality/production-verification.md). The candidate is not production complete until its PR checks, merged release and exact production replay complete.

Routine maintenance should reopen product expansion only when at least one of these signals appears: repeated user friction with reproduction, a security or data-integrity defect, a dependency/runtime/browser change that breaks a supported workflow, measured performance regression on supported workloads, or a specific and economically valuable request. Maintain critical regressions for create/edit/preview, package and build error recovery, local persistence/export, ZIP conflicts, publication, project switching and Vibe review. Re-check dependencies and licenses on update; do not widen the runtime contract as a cleanup task.

The support surface today is the project README, issue templates and the friction register. Review submitted issues for reproducibility and user impact before reopening a feature. A new view, hosted capability, model provider, local inference engine or cross-device service needs its own scope and authorization.

## Stopping point

After Website Starter and confirmed-URL sitemap export/publication semantics pass and are released, stop the parity campaign. Do not add a new compiler family, local AI runtime, service-worker cache, OPFS migration, hosted project service, collaboration layer, social surface, new development view or agent integration without demonstrated demand and a separate decision. Remaining open gates are external evidence requirements, not concealed feature claims: live authorized OpenAI/Ollama generation, authenticated CodePen task comparison, physical touch and assistive technology, long-session memory on representative hardware, and cross-browser storage behavior.
