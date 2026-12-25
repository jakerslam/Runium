# Runium — Design System Polish & Theme Unification Audit (PR 1)

**Date:** 2026-12-24  
**Base commit:** `738068d` (`origin/main`)  
**Branch:** `feat/theme-tokens` (zero overlap with open PRs #108 and #104)

## 1. Quantified CSS & Color Autopsy

Total stylesheet footprint: **2,887 LOC** across 15 CSS files, containing **1,131 hardcoded hex color occurrences**:

| File | Hex-color lines | Total LOC | Migration wave |
|---|---:|---:|---|
| `src/components/Utilities/codePlayground.css` | 387 | 1,146 | Wave 3 (post-PR #108/#104) |
| `src/components/Utilities/codeStudioVibeWorkspace.css` | 160 | 414 | Wave 2 (Vibe Code polish) |
| `src/components/Utilities/codeStudioPlayground.css` | 54 | 174 | Wave 3 |
| `src/components/Workbench/dockableWorkbench.css` | 35 | 105 | Wave 2 (post-PR #108) |
| `src/components/Utilities/runiumDialog.css` | 18 | 23 | Wave 2 |
| `src/components/Utilities/aiConnections.css` | 18 | 137 | Wave 2 |
| `src/components/projectLibrary.css` | 15 | 143 | Wave 2 |
| `src/components/Utilities/runiumSelect.css` | 12 | 28 | Wave 2 |
| `src/components/developmentCoordination.css` | 11 | 511 | **Wave 1 (this PR)** |
| `src/shell.css` | 10 | 28 | **Wave 1 (this PR)** |
| `src/components/Utilities/actionMenu.css` | 8 | 12 | Wave 2 |
| `src/components/Utilities/studioShell.css` | 7 | 100 | Wave 2 |
| `src/components/Utilities/studioBetaGuide.css` | 3 | 11 | Wave 2 |
| `src/components/feedback.css` | 2 | 29 | Wave 2 |

### Key root causes
1. **Dark-only root tokens:** `src/shell.css` defined `--rn-bg: #0f1216`, `--rn-editor-bg: #0d1117`, and `--rn-surface: #161b22` unconditionally on `:root` with zero light-mode definitions or `prefers-color-scheme` support.
2. **Hardcoded shell text colors:** `.runium-header a` (`#fff`) and `.runium-header .runium-nav` (`#aeb7c5`) bypassed `--rn-text` / `--rn-text-muted`.
3. **Neutral-gray fallback hacks:** `developmentCoordination.css` used `rgba(128, 128, 128, ...)` borders and literal status hexes (`#2563eb`, `#dc2626`, `#16a34a`, `#d97706`) instead of semantic tokens.
4. **No independent editor/terminal override contract:** No attribute-driven CSS token layer existed to let editor and terminal follow app appearance by default while supporting explicit overrides without remounting state.

## 2. Theme Architecture (PR 1 Foundation)

- **Source of truth:** `src/styles/tokens.css`, imported at the top of `src/shell.css`.
- **Modes:**
  - `system` (default): follows OS `prefers-color-scheme`
  - `light`: `data-theme="light"` — genuinely designed neutral light surfaces, crisp low-contrast borders, accessible ink hierarchy
  - `dark`: `data-theme="dark"` — preserves Runium's restrained neutral dark surfaces (`#0f1216`, `#161b22`, `#1c222b`)
- **Mode identities (accents only, never full-workspace tints):**
  - Simple Dev: `--rn-mode-simple` (green)
  - Advanced Dev: `--rn-mode-advanced` (blue)
  - Vibe Code: `--rn-mode-vibe` (purple)
- **Editor & terminal overrides:** `data-editor-theme` and `data-terminal-theme` default to matching the resolved app theme (`match`), overriding only `--rn-editor-*` / `--rn-terminal-*` tokens via CSS — **zero React remounts, zero lost terminal sessions or editor state**.
- **Preference persistence:** `src/runtime/themePreferences.ts` stores preferences safely in `localStorage` (`runium:theme:v1`).

## 3. Remaining Waves (Follow-up PRs)

- **Wave 2:** Migrate `runiumDialog.css`, `runiumSelect.css`, `actionMenu.css`, `projectLibrary.css`, `studioShell.css`, `feedback.css`, `aiConnections.css`, and `codeStudioVibeWorkspace.css` to semantic `--rn-*` tokens; wire Settings appearance selector (app / editor / terminal).
- **Wave 3:** Migrate `dockableWorkbench.css`, `codeStudioPlayground.css`, and `codePlayground.css` after PR #108 and PR #104 land; add CodeMirror & xterm theme adapters reading `resolveEffectiveTheme`.
