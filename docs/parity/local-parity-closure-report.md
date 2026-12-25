# Runium — CodePen & Replit Local Parity Closure Report

- **Source commit:** `fe7f1f1` (`origin/main`)
- **Open PR at snapshot:** [#142](https://github.com/jakerslam/Runium/pull/142) (`fix/views-menu-outside-click` — closes views menu on outside click/Escape and bumps `layoutStorageKey` from `v1` to `v2`)
- **Companion assessments:** [Local development milestones](local-development-milestones.md), [CodePen 2.0](codepen-2.md), [Replit browser-native](replit-browser-native.md), [Native Runtime I](../native-runtime/architecture.md)

## Milestone status

| Milestone | Status | Summary |
| --- | --- | --- |
| **Milestone A — CodePen browser-native authoring parity** | **Implemented (acceptance suite partial)** | Simple Dev configurable panels, visual layout preset picker, live/manual preview, HTML/CSS/JS/TS/React/Tailwind/Sass/Less/Stylus/Markdown compilation, browser ESM packages, snapshots, export, GitHub Pages publishing, and P0 `triggerRun()` snapshot fix (`fe7f1f1`). |
| **Milestone B — Replit machine-local native parity** | **Experimental (gated)** | Loopback companion, workspace materialization with three-way hash comparison, Node/npm/pnpm/Vite/Express/SQLite/Vitest workflows exist experimentally and remain disabled in hosted/production builds pending owner security review and approval. |
| **Milestone C — Self-hosted Runium development** | **Not yet certified** | Dependent on native workspace scalability (source-only manifests / incremental sync beyond current size caps) and full end-to-end Runium-in-Runium cycle verification. |

## Recent integration evidence

- **PR #138 (`d372679`)** — Unified bottom panel labels (`Console`, `Output`, `Tests`), tightened Console/Tests chrome, extracted `CodeStudioBuildExtras.tsx` (shrinking `CodeStudioWorkspace.tsx`), hid empty asset inspector, added `renderGroupActions` slot in `DockableWorkbench.tsx`, added `Copy path` to Explorer file menu, grouped Simple Dev panel `⤢ ×` buttons, added `SimpleDevLayoutPicker.tsx`.
- **PR #139 (`8048850`)** — Merged terminal search row into session actions row (`e2e/terminal-quality.spec.ts`: **1 passed, 9.4s**); halved default bottom panel height (`Math.max(140, Math.round(height * 0.115))`).
- **PR #140 (`1bc9a36`)** — Bumped `layoutVersion` `3 → 4`.
- **PR #141 (`fe7f1f1`)** — P0 fix: `triggerRun()` now resolves `latest` from `projectsRef.current` instead of the stale `activeProject` React render closure.
- **PR #142 (open)** — Outside-click / `Escape` dismissal for views hamburger menu; bumped `layoutStorageKey` `v1 → v2` because `DockableWorkbench` migrated `version` in place while retaining the cached layout.

## Capability classification summary

1. **Verified equivalent (browser-local):** HTML/CSS/JS/React/TS authoring & live preview, configurable Simple Dev panels, visual layout presets, Explorer operations, integrated browser terminal (`e2e/terminal-quality.spec.ts` passing), project snippets (`runium.snippets.json`).
2. **Implemented but unverified end-to-end:** Full P0 edit-run-preview Playwright matrix across Vanilla, React/TS, multi-file panels, syntax error/recovery, and cross-view switching (code fix landed in #141; browser acceptance suite remains open).
3. **Implemented with meaningful limitations:** Browser ESM package resolution (no arbitrary npm trees/native addons), browser Git/GitHub (no unrestricted host Git CLI), offline editing (cached-only; cold startup without network unsupported), Pyodide Python (no native wheels/OS access).
4. **Requires native execution (experimental, gated):** Node/npm/pnpm installs, Vite/Express servers, SQLite persistence, Vitest, native Git, process groups. Disabled in hosted/production builds pending independent security review.
5. **Requires hosted infrastructure / outside scope:** Cloud compute, hosted containers, cloud accounts/sync, social discovery, managed databases, exhaustive VS Code extension parity, autonomous agent harness parity.

## Remaining focused actions

1. Merge PR #142 once checks complete.
2. Add Playwright browser acceptance coverage asserting actual rendered preview DOM updates after edits + immediate Run (Vanilla HTML/CSS/JS, React/TS, syntax error recovery).
3. Keep native execution disabled in production until explicit owner approval of the threat model in [Native Runtime I](../native-runtime/architecture.md).
4. Defer WebContainers, Docker-by-default, cloud accounts, and additional competing runtimes until demonstrated user value justifies cost and security risk.
