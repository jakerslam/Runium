# Runium semantic icon registry

Runium uses Lucide React as its shared icon language. Prefer these symbols for the action named in the first column. Use a visible text label when the action is primary or an icon could be ambiguous; icon-only controls need an accessible name and tooltip. Do not use the symbol alone to communicate a destructive or irreversible action.

| Action | Preferred Lucide symbol | Accessible label | Notes |
| --- | --- | --- | --- |
| Run / execute | `Play` | `Run` or `Run project` | Right-facing triangle; retain the existing primary blue action treatment. |
| Stop | `Square` | `Stop` / `Stop preview` / `Stop generation` | Square only; do not reuse pause bars. |
| Pause | `Pause` | `Pause` | Use only for resumable execution. |
| Restart / refresh | `RotateCcw` or `RefreshCw` | `Restart preview` | Prefer `RotateCcw` for restoring/restarting; `RefreshCw` for refreshing fetched content. |
| Save | `Save` | `Save` / `Save layout` | Keep project save and layout save labels distinct. |
| New file | `FilePlus2` | `New file` | Pair with the file destination in an accessible description when ambiguous. |
| New folder | `FolderPlus` | `New folder` | Use in explorer creation menus. |
| Explorer | `Files` | `Explorer` | File tree destination. |
| Search | `Search` | `Search files` / contextual search label | Scope the label to the target panel. |
| Source control | `GitBranch` | `Source control` | Avoid a generic branching arrow for unrelated navigation. |
| Run and debug | `BugPlay` | `Run and debug` | Distinguish from ordinary Run. |
| Extensions | `Blocks` | `Extensions` | Do not use a puzzle piece as a generic settings symbol. |
| Terminal | `SquareTerminal` | `Terminal` | Use prompt imagery only for terminal surfaces. |
| Problems | `CircleAlert` | `Problems` | Pair with counts/status when available. |
| Settings | `Settings` | `Settings` | Consistent gear shape across views. |
| Close | `X` | Contextual close label | Include the file/panel name where multiple closes are present. |
| Split editor | `PanelLeft` | `Split editor` | Current Dockview implementation uses `PanelLeftClose` for closing the side panel; preserve that distinct meaning. |
| Collapse tree | `ListCollapse` | `Collapse all` | Explorer tree only. |
| Expand tree | `ListTree` | `Expand tree` | Avoid using a plus for expand-all. |
| More actions | `MoreHorizontal` | `More actions` | Use ellipsis only for a real overflow menu. |
| Send prompt | `ArrowUp` | `Send message` | Disabled until prompt text is present. |
| Stop generation | `Square` | `Stop generation` | Same stop convention as execution; label distinguishes scope. |
| View changes | `GitCompareArrows` | `View changes` | Diff surface, not source-control destination. |
| Attach context | `Paperclip` | `Attach context` | Keep selected files visible after attachment. |
| Simple Dev view | `Code2` | `Simple Dev` | Category icon for the lightweight frontend playground. |
| Advanced Dev view | `PanelLeft` | `Advanced Dev` | Category icon for the professional workbench. |
| Vibe Code view | `Sparkles` | `Vibe Code` | Category icon for the AI pairing workspace. |
| Open file | `Search` | `Open file` | Opens Quick Open in file mode. |
| Command Palette | `Command` | `Command palette` | Opens the workbench command list. |

## Use rules

- Keep the same icon, label, tooltip, and behavior for the same action across Simple Dev, Advanced Dev, and Vibe Code.
- Use icon-only treatment for compact secondary actions. Primary actions retain a text label.
- Icon buttons must expose `aria-label`; `title` alone is not sufficient for accessible naming.
- Decorative SVG children use `aria-hidden="true"` so they do not create duplicate names.
- Toggle buttons expose `aria-pressed`; menus expose expanded state on their trigger and return focus after Escape.
- Use `disabled` for unavailable actions and explain non-obvious disabled states in nearby text or a tooltip.

## Current coverage

Advanced Dev panel primitives use labeled icon buttons, shared toolbar groups, and overflow menus in `CodeStudioPanelPrimitives.tsx`. The vertical activity rail uses `Files`, `Search`, `Package`, `History`, `GitBranch`, `Bug`, `BugPlay`, `FileCode2`, and `SquareTerminal` for Files, Search, Packages, History, Git, Tests, JavaScript Debugger, Python, and Terminal. All nine icons render at 18px with a 1.75 stroke in uniform 42px hit targets; each button has a task-specific accessible name and tooltip. At mobile widths the redundant rail is hidden and the named workspace pane selector remains available. The rail's selected activity is independent of editor focus and persists with the workbench layout. See `e2e/shared-sidebar-navigation.spec.ts` and `docs/quality/interaction-audit.md` for measured behavior and coverage.

The shared development-view switch uses `Code2`, `PanelLeft`, and `Sparkles` for Simple Dev, Advanced Dev, and Vibe Code, while retaining visible text labels. Advanced Dev's compact Quick Open and Command Palette actions expose explicit `aria-label` values when their labels visually collapse at 390px. Their dialogs return focus to the invoking button after Escape.
