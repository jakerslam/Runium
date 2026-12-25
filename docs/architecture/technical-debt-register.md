# Runium — Architectural Debt Autopsy & Technical Debt Register

**Date:** 2026-12-24  
**Base commit:** `8e09f4c` (`origin/main`)  
**Branch:** `feat/arch-debt-autopsy` (isolated from open PRs #108, #104, and #99)

---

## Phase 1 — Quantified Baseline Metrics

Measured across non-test TypeScript/TSX files under `src/`:

| Metric | Value | Notes |
|---|---:|---|
| Total non-test TS/TSX LOC (`src/`) | **26,062** | Excluding `*.test.*` |
| Largest file (`CodeStudioWorkspace.tsx`) | **2,864 LOC** | **11.0%** of all `src/` TS/TSX code; **4.2×** larger than #2 |
| #2 largest file (`DockableWorkbench.tsx`) | **684 LOC** | Currently touched by PR #108 |
| #3 largest file (`CodeStudioVibeWorkspace.tsx`) | **626 LOC** | Vibe prompt & change review |
| `useState` calls across `src/` | **316** | **78 (24.7%)** inside `CodeStudioWorkspace.tsx` |
| `useEffect` calls across `src/` | **157** | **37 (23.6%)** inside `CodeStudioWorkspace.tsx` |
| `useRef` calls in `CodeStudioWorkspace.tsx` | **19** | Paired with 11 `useCallback`, **0 `useMemo`** |
| Explicit `any` in non-test `src/` | **3** | 1 in `solid-babel-plugin.d.ts`, 2 in `codeStudioTypeScriptService.ts` (string literal) — **remarkably clean** |
| Bare `catch {}` blocks in `src/` | **1** | `src/components/Utilities/notebookKernelSandbox.ts:138` |
| Entries in `src/components/Utilities/` | **148** | 118 non-test files in one flat directory |
| Entries in `src/runtime/` | **134** | 75 non-test files in one flat directory |

### Open PR concurrency inventory (at `8e09f4c`)
- **PR #108** (`cursor/recover-panel-placement-eb4f`): `README.md`, `e2e/workbench-panel-placement.spec.ts`, `CodeStudioWorkspace.tsx`, `DockableWorkbench.tsx`
- **PR #104** (`feat/explorer-fortification-siege`): `codeStudioFilesystem.ts`, `codeStudioFilesystem.test.ts`, `CodeStudioWorkspace.tsx`, `e2e/explorer-fortification.spec.ts`
- **PR #99** (`codex/fix-vibe-provider-function`): Superseded stale branch

**Avoided:** `CodeStudioWorkspace.tsx`, `DockableWorkbench.tsx`, `codeStudioFilesystem.ts`, `README.md`, and all active e2e specs.

---

## Phase 2 — Prioritized Technical Debt Register

Ranked by **remediation value** (impact × safety ÷ conflict risk):

| ID | Issue & Affected Files | Root Cause | Severity | Current Operational Impact | Maintenance Risk | Complexity | Proposed Solution | Concurrent Conflicts | Measurable Acceptance Criteria |
|---|---|---|---|---|---|---|---|---|---|
| **TD-01** | **Monolithic `CodeStudioWorkspace.tsx`** (`2,864 LOC`, 78 `useState`, 37 `useEffect`, 0 `useMemo`) | Rapid feature accumulation into one orchestration component mixing Explorer, Editor, Git, Preview, Diagnostics, Search, History, Terminal, and Project Options | **Critical** | #1 merge-conflict hotspot across parallel agents; every state update re-renders large subtrees | Very high — slows every agent/human edit and increases regression blast radius | High (multi-PR) | After PR #108 and PR #104 merge, extract cohesive slices incrementally: (1) Explorer panel component + hook, (2) Search/Replace hook, (3) Project Options menu actions, (4) Git/History hooks | **Blocked** while PR #108 & PR #104 touch `CodeStudioWorkspace.tsx` | Reduce `CodeStudioWorkspace.tsx` below 1,500 LOC across 4+ small PRs with zero Playwright regressions |
| **TD-02** | **Duplicate ambient declaration literal** (`src/components/Utilities/codeStudioTypeScriptService.ts:33,146`) | Copy-pasted 630-char TypeScript `declare module` string used both at initialization and reset | **Low-Med** | Drift risk if one copy is updated without the other | Medium | Low | Extract a single module-level `DEFAULT_EXTERNAL_DECLARATIONS` constant | **None** — **Fixed in this PR** | Single source of truth; 15/15 `codeStudioTypeScriptService.test.ts` pass |
| **TD-03** | **Flat `src/components/Utilities/` (148 entries) & `src/runtime/` (134 entries)** | Organic growth without domain subdirectories (except new `src/runtime/coordination/`) | **Medium** | High cognitive load when locating modules; encourages duplicated helpers | High as file count grows | Medium | Migrate by domain incrementally (`runtime/git/`, `runtime/preview/`, `runtime/ai/`, `runtime/filesystem/`) with barrel re-exports only when needed | Low-Med (coordinate with open PRs to avoid rename conflicts) | Top-level entries in each folder reduced below 40 |
| **TD-04** | **Unmemoized derived computations in `CodeStudioWorkspace.tsx`** (`0 useMemo` alongside 78 `useState`) | Derived file lists, folder hierarchies, search results, and save labels recomputed every render | **Medium** | Extra CPU work during rapid keystrokes in large imported repositories | Medium | Low-Med | Wrap pure derived trees/lists (`explorerFolders`, `snapshotDiff`, filtered files) in `useMemo` | **Blocked** by PR #108 & PR #104 | Profiled re-render count drops on keystroke in 100+ file project |
| **TD-05** | **Silent bare `catch {}` in `notebookKernelSandbox.ts:138`** | Intentional best-effort cleanup of `/home/pyodide/data` without explanatory comment | **Low** | Ambiguous intent during audits (looks like swallowed error) | Low | Trivial | Add brief comment explaining why missing directory is expected — **Fixed in this PR** | **None** | Zero unexplained bare `catch {}` blocks in `src/` |
| **TD-06** | **Local `node_modules` drift (`@huggingface/transformers`)** | `origin/main` added `@huggingface/transformers` to `package.json`, leaving stale local installs failing `tsc --noEmit` in `src/runtime/localCompletion.worker.ts` | **Low** | Confuses local typechecks until `pnpm install` is re-run | Low | Trivial | Document/remind contributors to run `corepack pnpm install --frozen-lockfile` after pulling `main` | None | Clean `corepack pnpm build` after lockfile install |
| **TD-07** | **Binary evidence screenshot churn (`docs/design/evidence/*.png`)** | Playwright tests write screenshots directly to committed paths, guaranteeing non-mergeable conflicts across concurrent UI branches (seen in PR #99) | **Medium** | Repeated manual conflict resolution on binary files | High under parallel agents | Low | Store CI screenshots as workflow artifacts or separate opt-in update flag; keep only curated baseline images committed | Low | Zero binary PNG merge conflicts across 5 consecutive parallel UI PRs |
| **TD-08** | **Large third-party/compiler chunks in production build** | Browser-bundled toolchains (`sass`, `linter`, `mjml`, `compiler-sfc`) exceed 500 kB chunk warning threshold | **Low-Med** | First-use latency on mobile/low-memory devices (already lazy-loaded) | Medium | Medium | Audit `vite.config.ts` `manualChunks` after stabilization; keep lazy loading | None | No new regressions in initial startup bundle gzip size |

---

## Phase 3 — Phased Remediation Roadmap

1. **Now (Zero-conflict stabilization — this PR):**
   - Baseline metrics & Technical Debt Register (`TD-01`–`TD-08`).
   - Extract `DEFAULT_EXTERNAL_DECLARATIONS` in `codeStudioTypeScriptService.ts` (**TD-02**).
   - Clarify bare `catch {}` in `notebookKernelSandbox.ts` (**TD-05**).
2. **Next (After PR #108 & PR #104 land):**
   - **TD-04:** Memoize derived explorer/project computations in `CodeStudioWorkspace.tsx`.
   - **TD-01a:** Extract Explorer tree panel & keyboard controller into `src/components/Utilities/CodeStudioExplorer.tsx`.
   - **TD-01b:** Extract Search/Replace panel state into a focused hook.
3. **Later (Ongoing hygiene):**
   - **TD-07:** Gate screenshot writes behind an env flag in Playwright tests.
   - **TD-03:** Group `src/runtime/` into domain folders as features settle.
   - **TD-08:** Periodic lazy-chunk size check.
