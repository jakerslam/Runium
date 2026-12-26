# Pro Dev workbench parity

Baseline: origin/main at `f89c4a3` (0.7.0). Scope is the browser workbench. Runtime services remain owned by the local parity campaign. This is a capability ledger, not a claim of VS Code compatibility.

Levels: L0 missing, L1 partial, L2 functional, L3 behaviorally verified, L4 reliable through dogfood, L5 professionally refined. Ratings below apply to the stated scope only. A passing unit test does not establish L4.

| Capability | Current behavior | Reference / gap | Acceptance criterion | Evidence / level |
|---|---|---|---|---|
| Commands | Shared catalog with categories, fuzzy ranking, recency and disabled explanations | VS Code has contextual command bindings throughout | Execute a command and retain recency; unavailable actions cannot run | navigation unit and browser tests, L3 |
| Quick Open | Path search, recent files, > commands, @ document, # workspace, : line | Symbol service supports JS/TS; no Python symbol provider | Select files and locations without mouse | navigation test and repository replay, L3 for files |
| Navigation | File history with back/forward and Alt+Left/Right | Cursor and last edit history are not tracked | Back/forward restore file; new navigation clears forward history | history unit and browser test, L3 |
| Editor | CodeMirror pairing, indentation, folding, search, multiple cursors and selection | Context menu exposes supported JS/TS actions; column selection uses CodeMirror | Edit, undo, add cursors and fold | editor craftsmanship suite, L2 pending clean rerun |
| Language intelligence | JS/TS worker completion, hover, signatures, definitions, type definitions, references, rename and fixes | Other languages have syntax only; full code actions remain incomplete | Navigate and review actual language edits | existing completion test; L2 |
| Tabs | Split, reorder, move, close, reopen and pin; state stored per group | Pin protects against bulk close, explicit close still works | Restore pinned tabs and shared file content | navigation browser test; L3 for pin |
| Explorer | Nested tree, inline rename, extension confirmation, drag and bulk selection | Copy and paste and large tree virtualization remain partial | Preserve paths; prevent overwrite and confirm destructive changes | explorer regression suite, L2 pending clean rerun |
| Search | Case, regex, word and path filters, grouped results, review and selected replacement with snapshot | Regex worker cancels on timeout; literal search is synchronous | Filter results, review files, reject changed project | search unit and browser workflow, L3 when browser passes |
| Layout | Dockview groups, panel moves, presets, named layouts and per-project restoration | External sidebar is distinct from viewport panels | Add to requested group and restore layout | panel placement and keyboard resize tests, L3 when passing |
| Activity bar | Compact navigation, keyboard focus, contextual sidebar | Some secondary views remain permanently visible | Open and close sidebar without changing editor content | cross-view browser tests, L2 |
| Git | Browser local Git supports status, diffs, staging, commits and branches | Remote and conflict behavior depend on provider; no line blame | Stage and commit without losing edits | existing Git panel; L2 |
| Diff | Revision and change review surfaces | Inline hunk staging and changed-line navigation incomplete | Review before applying and retain recovery snapshot | search review and existing diff UI, L2 |
| Problems | Search, diagnostic source navigation and fixes where available | Severity and grouping not uniform across sources | Navigate a real diagnostic | existing problems panel, L2 |
| Debug | Isolated single-file JavaScript stepper | No general multi-file debugger or Python debugger | Inspect real scope and step only supported code | existing stepper, L1 |
| Tests | Browser test discovery and execution | Runtime and framework coverage limited | Run an individual test and inspect failure | existing Tests panel, L2 |
| Terminal | Browser filesystem sessions, search, history, split and clipboard | No native shell escalation; command set limited | Create session and use file commands | terminal-quality browser suite, L3 |
| Output | Separate build output and console | Large output filtering and channel controls vary | Inspect source and clear output | existing panels, L2 |
| Settings | Search by section, existing editor and runtime controls | User and project preference precedence is not fully unified | Filter settings and persist changes | browser workflow, L3 when passing |
| Accessibility | Labeled controls, keyboard resizing and menu dismissal | Full screen reader audit and all menu variants remain open | Keyboard traversal and visible focus | resize suite and editor menu test, L2 |
| Runtime | Browser capability boundaries and optional authorized native runtime | Native debugger and remote execution are not available in browser | Never imply native execution without authorization | existing runtime contract, L2 |
| Performance | Quick Open avoids ranking while closed; indexed file list reused | See measured sample timings; load and hardware affect results | Measure ordinary and large projects against 100 ms target | repository replay, L2 |

## Commands and shortcuts

Open file: Ctrl/Cmd+P. Commands: Ctrl/Cmd+Shift+P or `>`. Document symbols: `@`; workspace symbols: `#`; line: `:`. File history: Alt+Left/Right. Editor: F12 definition, Shift+F12 references, F2 rename, Ctrl/Cmd+Shift+F format, Ctrl/Cmd+Alt+O organize imports, Ctrl/Cmd+Alt+Up/Down add cursors, Ctrl/Cmd+Shift+L select occurrences, Ctrl/Cmd+Shift+T reopen tab. Browser reserved shortcuts and OS key handling may vary. The command catalog in `proWorkbenchNavigation.ts` is the source of labels and handlers; editor-specific bindings remain in CodeMirror.

## Evidence

[Rendered screenshots](pro-dev-evidence/) cover both themes at 1440 × 900. Before is the baseline; after includes the replacement review and updated palette. The Change Review panel is empty until a proposal exists. Search review screenshots show actual proposed changes. Screenshots use the default Counter project.

The local replay script `scripts/dogfood-pro-workbench.mjs` seeds bounded tracked source samples into isolated browser storage. Seven repositories were replayed; file search, navigation, splitting, editing and reload restored both editor groups and the edit in each. These samples do not prove complete import, dependency installation, runtime execution or full repository compatibility. The Python-only samples have no TypeScript symbols. See [replay results](pro-dev-evidence/replay.jsonl) for commits, sample sizes and timing. Quick Open measurements ranged from 7 to 372 ms; timings include browser automation and were collected under concurrent load. They are not hardware-independent benchmarks.

Local verification: 114 unit files and 485 tests passed; type checking, production build and file-size checks passed. The focused browser run passed 13 checks, and the desktop size check passed at 1024, 1280, 1440, 1920 and 2560 pixels.

After reconciling the local parity workbench changes, 490 unit tests and nine focused browser checks passed, along with type checking and the file-size check.

## Remaining work and boundaries

Full L4 requires sustained development in each repository, complete Git/debug/test workflows and measured interaction latency without competing workloads. The browser cannot replace a native shell, language server for every language, full debugger, or arbitrary package installation. Shortcut remapping, per-location history, virtualized Explorer, hunk staging, blame, general code actions and richer settings precedence remain open. Local execution requires explicit authorization. No cloud infrastructure, extension marketplace, or replacement editor/docking framework is included.

The replay and screenshot scripts are reproducible against a running local server. Use `node scripts/capture-pro-workbench.mjs URL OUTPUT` and `node scripts/dogfood-pro-workbench.mjs URL Name=/path/to/repo`.
