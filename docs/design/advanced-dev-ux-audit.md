# Runium — Advanced Dev UX, Interaction & Terminal Polish Audit

**Branch:** `feat/terminal-ux-polish` (draft [PR #136](https://github.com/jakerslam/Runium/pull/136))  
**Base commit:** `b2cb6b7` (`origin/main`)

## 1. Advanced Dev Capability Matrix

| Capability | Status | Notes |
|---|---|---|
| Activity bar & contextual sidebar | Implemented | Left-side activity bar switching Explorer, Search, Packages, History, Git, Tests, JS Debugger, Python, Terminal |
| File Explorer | Implemented & fortified | Nested folders, icons, keyboard nav (`ArrowRight`/`Left`), drag-and-drop, rename collision guard, footer count (`PR #104`) |
| Editor tabs & split groups | Implemented | Multiple tabs, close button contained inside cell (`PR #124`), split right/down, per-group persistence |
| Docking infrastructure | Implemented | Dockview-react with auto-saved layout; redundant `Save layout` button removed (`PR #135`) |
| Live Preview | Implemented | Sandboxed iframe preview with restart/stop, responsive sizing, console forwarding |
| Terminal (bottom panel) | Implemented, polished here | Real `xterm.js`, multi-session tabs, rename, close, split, output search, clear, history |
| Problems & Output | Implemented | Shared bottom Dockview group (`Problems`, `Debug Console`, `Build Output`, `Terminal`, `Tests`) |
| Git interface | Implemented | Local `isomorphic-git` status/diff/history/branches + `/api/git` gateway for authenticated remotes |
| Workspace toolbar | Implemented, simplified | Removed redundant `Save` (`PR #126`) and `Save layout` (`PR #135`); view-switcher hamburger on right (`PR #130`) |
| Theme unification | Partially complete | Semantic `--rn-*` tokens wired for Home, primitives, Studio shell, and editor surface (`PR #112/#123`); legacy hex cleanup in `codePlayground.css` remains incremental |

## 2. Removed / Consolidated Controls

| Control | Location | Reason |
|---|---|---|
| Manual `Save` icon button | `CodeStudioProjectControls.tsx` | Auto-save is default; kept `role="status"` announcement & error alert (`PR #126`) |
| Manual `Save layout` icon button | `DockableWorkbench.tsx` | Current Dockview layout auto-saves (`PR #135`) |
| Permanent virtual-FS warning `<footer>` | `CodeStudioTerminal.tsx` | Ate vertical rows on every session; unsupported commands already explain limits on invocation (`PR #136`) |
| Idle `"Browser filesystem"` toolbar label | `CodeStudioTerminal.tsx` | Visual noise when idle; `"Command running"` still appears during execution (`PR #136`) |

## 3. Terminal UX Assessment & Prioritized Friction Register

| ID | Priority | Finding | Status |
|---|---|---|---|
| TERM-01 | P2 | Permanent `<footer>` warning banner ate vertical height inside terminal panel | **Fixed** (`PR #136`) |
| TERM-02 | P2 | Idle `"Browser filesystem"` status label cluttered the search toolbar | **Fixed** (`PR #136`) |
| TERM-03 | P3 | `.cs-terminal-toolbar` row remains visible even when search is closed | Deferred — minor vertical space trade-off keeps search icon discoverable |
| TERM-04 | P3 | Native shell execution requires local companion | Documented boundary; no fake shell claimed |
