# Terminal docking review

## Decision

Use the existing Dockview bottom group for Terminal by default. The activity rail opens the existing terminal in its current group, including a group deliberately moved by the user. New terminals opened from the rail use the Problems group when available, or a group below the editor. The default layout gives the bottom group more height when Terminal is selected if it is too short for its controls and output.

## Candidates

| Arrangement | Editor and preview | Terminal and docking |
|---|---|---|
| Shared sidebar | Expanding the sidebar reduces horizontal space for both editor and preview. | Wide enough for commands at 520px, but activity switching changes workspace geometry. |
| Fixed bottom | Preserves horizontal space and uses vertical space. | Familiar placement, but limits customization. |
| Dockable bottom | Same default space tradeoff as fixed bottom. | Dockview allows users to move and split panels. Selecting Terminal preserves its current group. |

The dockable option uses the existing workspace layout and terminal session controls. The comparison of fixed bottom is a design assessment. A separate fixed implementation was not built. The previous sidebar screenshot is in [the design review](../terminal-design-review.md). The updated layout is shown in [the terminal screenshot](../design/evidence/terminal-bottom-1440.png).

## Verification

The shared sidebar browser test checks that Files and other sidebar destinations retain their width and position, that Terminal appears below the editor, and that the selected layout survives reload. The terminal browser test covers file commands, clipboard, sessions, split surfaces, search and repeated viewport resizing. Typechecking passed.

## Remaining limits

The terminal runs commands against the project filesystem and does not provide an operating system shell or PTY. Physical touch and screen reader testing remain outstanding. Keyboard sash resizing and popup denial and rejoin still need dedicated implementation and verification. Custom layouts are retained, including terminals moved into the sidebar.

## Window interaction follow-up

Dockview sashes now expose keyboard focus and separator size values. Arrow keys adjust the adjacent group by 10 pixels, or 40 pixels with Shift. Dockview still enforces the group size constraints. A blocked popout leaves the panel in the workspace and displays a retry message. Closing a popout lets Dockview return its panel to the workspace.

The browser test `e2e/workbench-accessible-resize.spec.ts` passed for width and height keyboard resizing, blocked popups, and closing a real browser popup. Typechecking passed. Screen reader announcements and physical touch behavior remain unverified.
