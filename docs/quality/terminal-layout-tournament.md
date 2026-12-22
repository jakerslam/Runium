# Terminal layout tournament

The existing browser filesystem terminal remains backed by xterm.js. It provides project commands, session tabs, search and resizing. It does not provide an unrestricted shell or PTY.

| Candidate | Assessment |
| --- | --- |
| A · Shared sidebar | The deployed baseline widened the left sidebar to 520px. This kept the terminal prominent but replaced Explorer and reduced preview width. |
| B · Bottom panel | A conventional bottom group preserves editor and preview width and leaves the shared activity sidebar intact. It uses vertical space and requires a separate way to reach the terminal. |
| C · Dockable bottom panel | The candidate uses the existing Dockview bottom group by default. The activity rail activates the existing terminal wherever the user has docked it. Custom layouts remain supported. |

**Selected:** C. The independent [baseline](campaign-independent-baseline.md) and [candidate review](campaign-candidate-review.md) observed the sidebar and bottom layouts at desktop and mobile widths. The candidate kept Explorer and the preview visible while running the terminal. Keyboard sizing and popup recovery are covered by [window tests](../../e2e/workbench-accessible-resize.spec.ts). Physical touch and screen-reader behavior remain unverified.

The rendered terminal screenshot is [here](../design/evidence/terminal-bottom-1440.png). The review is qualitative and does not establish a universal performance advantage.
