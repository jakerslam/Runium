# Runium — File Explorer Fortification Siege

**Branch:** `feat/explorer-fortification-siege` (branched cleanly from `origin/main` `ba1e6e7`)  
**Status:** Draft PR — isolated from Cursor PR #103 and other open PRs.

## Concurrency & Overlap Audit

Open PRs inspected prior to editing:
- **PR #103 (`cursor/workspace-entry-recovery-eb4f`):** `e2e/companion-discovery.spec.ts`, `e2e/ui-siege-dialog.spec.ts` — **zero overlap**.
- **PR #100–#102 (`feat/development-coordination*`):** `docs/coordination/*`, `src/runtime/coordination/*`, `src/components/DevelopmentCoordination.tsx`, `src/components/ProjectLibrary.tsx` — **zero overlap**.
- **PR #99 (`codex/fix-vibe-provider-function`):** Stale conflicting branch (touches `CodeStudioWorkspace.tsx`, `api/vibe.ts`, etc.). Noted as potential future merge reconciliation if PR #99 is ever revived.
- **PR #98 (`codex/companion-reconnection`):** Companion files — **zero overlap**.
- **PR #97 (`codex/ui-siege-assets`):** `CodeStudioEditorGroup.tsx`, `e2e/ui-siege-assets.spec.ts` — **zero overlap**.
- **PR #96 (`codex/ui-siege-evidence`):** Evidence screenshots and UI siege specs — **zero overlap**.

Not modified: Development Coordination, MCP infrastructure, deployment workflows, Vibe providers, or unrelated browser tests.

## Friction Register & Root-Cause Findings

| ID | Area | Severity | Reproducibility | Root Cause | Resolution |
|---|---|---|---|---|---|
| EXP-01 | Keyboard navigation (`ArrowRight`) | High | Deterministic | `CodeStudioWorkspace.tsx` queried `[role=group] .cp-file-btn` when expanding/entering a folder, focusing a non-focusable `<div>` instead of the focusable `.cp-folder-button` / `.cp-file-name-open` controls used by the rest of the tree. | Updated `ArrowRight` selector to `[role=group] .cp-folder-button, [role=group] .cp-file-name-open`. |
| EXP-02 | Folder rename validation | High | Deterministic | `renameFolder` checked only `activeProject.folders` (missing implicit directories in Git-imported projects) and did not reject `.`, `..`, `\`, or `\0` in the new leaf name. | Switched collision check to `projectDirectories(activeProject)` + normalized `projectPath(file.name)` and rejected `.`, `..`, and path separators/null bytes. |
| EXP-03 | Footer folder count accuracy | Medium | Deterministic | Footer rendered `activeProject.folders?.length ?? 0` rather than `explorerFolders.length`, reporting `0 folders` on Git-imported projects with implicit nested directories. | Changed footer count to `explorerFolders.length`. |
| EXP-04 | Path normalization & language inference in `writeProjectText` | High | Deterministic | `writeProjectText` compared `file.name === name` without `projectPath()` normalization (creating duplicate entries on `./` or `/` prefixed paths) and omitted `.less`/`.styl` from its CSS regex. | Normalized lookup via `projectPath(file.name) === absolute` and broadened stylesheet detection to `/\.(?:css|scss|sass|less|styl)$/i`. |
| EXP-05 | No-op drag-and-drop undo pollution | Medium | Deterministic | `dropPaths` called `rememberFileOperation` and `updateProject` even when `editProjectSelection` returned the original project reference (dragging a file onto its own parent folder). | Added `if (next === activeProject) { setSelectedPaths([]); return; }` early exit. |

## Changed-File Inventory

- `src/runtime/codeStudioFilesystem.ts` (+2/-2)
- `src/components/Utilities/CodeStudioWorkspace.tsx` (+6/-4)
- `src/runtime/codeStudioFilesystem.test.ts` (+20/-0)
- `e2e/explorer-fortification.spec.ts` (new Playwright regression & workflow spec)
- `docs/quality/evidence/explorer-fortification/explorer-nested-tree-1440.png` (captured)
- `docs/quality/evidence/explorer-fortification/explorer-after-workflow-1440.png` (captured)
- `docs/quality/explorer-fortification-siege.md` (this report)

## Verification Results

- **Unit tests:** `corepack pnpm vitest run src/runtime/codeStudioFilesystem.test.ts src/components/Utilities/codeStudioExplorerFiles.test.ts` — **17/17 passed**.
- **Playwright browser tests:**
  - `e2e/explorer-tree.spec.ts` — **passed (4.7s)**.
  - `e2e/explorer-fortification.spec.ts` — **passed (4.7s)**, verifying EXP-01 (`ArrowRight` focus into a file inside an expanded folder), EXP-03 (`5 folders` footer count across nested implicit directories), creating/activating a deeply nested file (`src/components/Utilities/panel.ts`), Collapse/Expand all, explicit Save, full page reload persistence, and screenshot capture.

## Remaining Limitations & Deferred Items

- Full inline VS Code-style F2 rename editing (replacing `studioPrompt`) and OS-level external drag-and-drop are left deferred to avoid broadening scope.
- `src/components/Utilities/CodeStudioEditorGroup.tsx` was intentionally left untouched to avoid overlapping PR #97.
- Local `tsc --noEmit` still hits 2 pre-existing errors in `src/runtime/localCompletion.worker.ts` because `@huggingface/transformers` is not installed in this checkout's `node_modules` (CI installs cleanly from the lockfile).
