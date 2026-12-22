# Window management assessment

See the [latest campaign review](quality/terminal-docking-review.md) for the current candidate and verification boundaries.

**Scope:** Runium's Advanced Dev workbench, based on Dockview React 8.11.1. This review covers the implementation and local browser evidence collected on 2026-12-21. It does not claim VS Code compatibility.

## Result

Runium supports resizable groups, tab reordering, moving a panel into another group, edge splits, nested layouts, maximize and restore, edge collapse and restore, named layouts, presets, and per-project layout persistence. The final browser pass closed two practical gaps:

1. The Explorer now lives in Dockview's real left edge group. The previous grid group displayed a collapse icon, but Dockview's collapse API only affects edge groups. The icon now has working collapse and reopen behavior, and the edge header stays at the top of the sidebar.
2. A focused tab can open its context menu with `Shift+F10` or the Context Menu key. The menu supports arrow navigation, Home/End, Enter/Space, Escape, and focus restoration. It includes “Move to new group” commands on all four sides, so keyboard users can split panels without dragging.

The workspace still uses the existing shared left activity group and the same Explorer panel for Files, Search, Packages, History, Git, Tests, JS Debugger, Python, and Terminal. The change does not add a second activity sidebar.

## Capability review

| Capability | Status | Evidence | Remaining limit |
|---|---|---|---|
| Tab reordering | Implemented and tested | `e2e/window-management.spec.ts`: drag Tests ahead of Problems; order survives reload. Screenshot: [workbench-tab-ordering.png](design/evidence/workbench-tab-ordering.png). | Keyboard reordering is not implemented. |
| Move tabs between groups | Implemented and stress tested | `e2e/dogfood-campaign.spec.ts`: 20 moves between Editor and diagnostics groups; existing groups and the preview remain available. | Pointer drag remains the direct move gesture. |
| Split left/right/top/bottom | Implemented and tested | `e2e/window-management.spec.ts`: 20 alternating nested splits through the tab menu; edge drag produces a visible left-side drop target before release. Screenshots: [workbench-tab-context-menu.png](design/evidence/workbench-tab-context-menu.png), [workbench-panel-split.png](design/evidence/workbench-panel-split.png), [dockview-edge-drop-before-release.png](design/evidence/dockview-edge-drop-before-release.png). | Very deep layouts still need longer-session usability review. |
| Group resize | Implemented and tested | `e2e/shared-sidebar-navigation.spec.ts`: drag the shared sidebar sash and verify its measured width changes. | Sash resizing has no Runium keyboard size control. |
| Collapse and reopen | Implemented and tested for the left Explorer edge group | `e2e/window-management.spec.ts`: collapse and reopen, then compare the restored width. | A user custom layout that moves Explorer into an ordinary grid group does not expose collapse, because Dockview only collapses edge groups. |
| Maximize and restore | Implemented and tested | `e2e/window-management.spec.ts`: maximize Problems, confirm Preview is hidden, restore, then confirm Preview and Explorer return. Screenshot: [workbench-panel-maximized.png](design/evidence/workbench-panel-maximized.png). | Floating and popout windows were not exercised in this browser pass. |
| Presets, reset, and saved layouts | Implemented and regression tested | `e2e/workspace.spec.ts` covers layout presets; `e2e/layout-migration.spec.ts` covers migration and reset; custom save/restore uses Dockview serialization. | Very old user-created layouts with custom Explorer placement are preserved and therefore may not have the edge collapse control. |
| Mobile and touch layout | Implemented for narrow screens | `e2e/mobile-workbench.spec.ts` and `e2e/shared-sidebar-navigation.spec.ts`: pane selector replaces split panes; no desktop layout mutation. | Touch resizing of desktop-width groups was not verified. On narrow screens, sashes are intentionally hidden and users select a single pane. |

## Stress evidence

The final development E2E run exercised 20 menu-driven splits across all four edges, including the keyboard path, at p50 **98 ms** and p95 **113 ms**, with **0 browser page errors**. The final built production-preview run repeated 20 splits at p50 **93 ms** and p95 **101 ms**, also with **0 page errors**. These end-to-end timings include Playwright scheduling and assertions; they are not isolated Dockview render timings.

The existing docking test exercised 20 moves between groups. The shared-sidebar test also dragged the sash, exercised repeated activity destinations, reloaded, and checked that the sidebar size, current tool, and editor content were recovered.

## Interaction notes

- The pointer edge-dock preview is a blue, directional region with the dragged panel title. It appears before release and changes the drop result from tab insertion to a new split.
- The context menu is positioned by Dockview. Runium adds keyboard focus handling because Dockview's menu rows are rendered as non-focusable `div[role=menuitem]` elements.
- The splitter test verifies the Explorer width changed by more than 25 px after a 44 px drag. Sash keyboard interaction and screen-reader announcements for precise size changes remain unverified.
- Dockview's built-in Float and Open in New Window commands remain exposed because the library supports them, but Runium does not yet have evidence for popout recovery, project switching across windows, or browser popup-blocking behavior.

## Closure queue

1. Add a keyboard-accessible width/height adjustment for sashes, or document a concrete supported alternative, then test it with a keyboard-only browser session.
2. Exercise pointer/touch resizing at tablet widths above the single-pane breakpoint on at least one touch device.
3. Verify Float and Open in New Window end to end, including popup denial, close/rejoin, focus, and project state.
4. Dogfood a crowded, deeply nested layout for a longer session and measure whether tab strip overflow or edge-group controls remain easy to reach.

**Assessment:** Workbench window management is **8/10** against the campaign target. Core pointer workflows, keyboard panel splitting, persistence, collapse, and restore now have browser evidence. Sash keyboard resizing and multi-window behavior still prevent a 9/10 score.
