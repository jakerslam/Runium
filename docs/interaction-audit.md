# Interaction audit

**Audit scope:** High-use workbench, tab, and panel interactions reviewed against the rendered Runium browser UI on 2026-12-21. The audit combines focused Playwright runs, existing regression coverage, and screenshots captured during drag/menu states. It does not claim every app control or every state has exhaustive screenshot coverage.

## Findings closed in this pass

| Surface | Observed issue | Change | Browser evidence |
|---|---|---|---|
| Explorer panel group | The collapse icon was rendered for ordinary grid groups, where Dockview's `collapse()` is a no-op. | The Explorer is now a true left edge group with a top header. Collapse is rendered only for actual edge groups and the saved expanded width returns on reopen. | `e2e/window-management.spec.ts`: collapse/reopen width check; `e2e/shared-sidebar-navigation.spec.ts`: resize, collapse, switch, reload. |
| Tab context menu | Dockview exposed `role="menuitem"` rows without keyboard focus or arrow navigation. | Added `Shift+F10` and Context Menu key invocation, first-item focus, ArrowUp/Down, Home/End, Enter/Space, Escape, and focus restoration to the invoking panel tab. | `e2e/window-management.spec.ts`: opens by keyboard, checks focus, navigates three items, activates a split, and verifies the moved tab regains focus. Screenshot: [workbench-tab-context-menu.png](design/evidence/workbench-tab-context-menu.png). |
| Panel placement | Keyboard users had no direct way to create a new group at a specific edge. | Added four actual Dockview `moveTo` actions to the tab menu. | 20 alternating nested splits across left/right/top/bottom in `e2e/window-management.spec.ts`. Screenshot: [workbench-panel-split.png](design/evidence/workbench-panel-split.png). |
| Drag intermediate state | Existing evidence only showed tab insertion into an existing group. | Added a pointer drag to the Editor's left edge and captured the target before releasing. | `e2e/window-management.spec.ts` asserts the left drop overlay; screenshot: [dockview-edge-drop-before-release.png](design/evidence/dockview-edge-drop-before-release.png). |
| Tab order | No regression had asserted drag reorder or its persistence. | Added a Tests-before-Problems reorder check that reloads the app and compares order. | `e2e/window-management.spec.ts`; screenshot: [workbench-tab-ordering.png](design/evidence/workbench-tab-ordering.png). |
| Maximize/restore | Panel-level Dockview maximize had not been directly verified. | Added a panel maximize/restore round-trip checking Preview and Explorer visibility after restore. | `e2e/window-management.spec.ts`; screenshot: [workbench-panel-maximized.png](design/evidence/workbench-panel-maximized.png). |

## Rendered-state coverage

| State or interaction | Coverage | Evidence or limitation |
|---|---|---|
| Default and selected | Covered across active Dockview tabs, selected activity rail items, current pane selection, active editor, and active layout. | `workspace.spec.ts`, `shared-sidebar-navigation.spec.ts`, `mobile-workbench.spec.ts`. |
| Hover and focus | Existing toolbar/panel audits cover hover/focus affordances; new context menu checks keyboard focus on open and during arrow navigation. | `panel-overflow-audit.spec.ts`, `accessibility-audit.spec.ts`, `window-management.spec.ts`. Not every icon has a separately captured hover screenshot. |
| Pressed/released | Exercised by pointer drag, Dockview menu actions, panel resize, activity selection, and preview controls. | Browser outcomes are asserted. Frame-by-frame pointer-down/up screenshots are not captured for each control. |
| Disabled | Existing panel overflow and format/diagnostic suites exercise disabled controls where the feature has an unavailable state. | `panel-overflow-audit.spec.ts`, `formatting-browser-compatibility.spec.ts`, `diagnostics-lifecycle.spec.ts`. Not every disabled state is enumerated here. |
| Loading | Compiler, tests, terminal, and provider surfaces have operation/loading coverage in their dedicated tests. | This audit does not re-run all asynchronous surfaces. See `e2e/` suites by capability. |
| Expanded and dismissed | Covers tab context menu, activity destinations, edge group collapse, maximize, preset change, mobile pane selection, and panel catalog in the existing suite. | `window-management.spec.ts`, `shared-sidebar-navigation.spec.ts`, `workspace.spec.ts`, `mobile-workbench.spec.ts`. |
| Error | Diagnostics and build output have lifecycle tests; the new window management stress tests assert zero page errors. | `diagnostics-lifecycle.spec.ts`, `window-management.spec.ts`. |
| Positioning and viewport collision | Dockview menu placement and edge drop overlay were visually reviewed at 1440×900. Existing workbench and panel overflow audits exercise responsive geometry. | Mobile and narrow layouts are covered; menu collision at very short heights and extreme browser zoom remain open. |
| Focus restoration | New context action checks restore focus after a split; Escape restores focus after dismissing the menu. Existing project/options popovers also test restoration. | `window-management.spec.ts`, `workspace.spec.ts`, `dogfood-campaign.spec.ts`. Pointer dismissal outside the menu is not expected to steal focus back. |

## Audit limits and closure queue

- `dockview-react` handles ordinary tab drag, panel transfer, tab group creation, group resize, floating, and popout. Runium now adds a keyboard path for new edge splits, but it does not add keyboard tab reordering or keyboard sash resizing.
- Narrow layouts use a pane selector and hide Dockview sashes. The tests confirm navigation and no desktop layout mutation, but a physical touch device was not available for touch-resize verification.
- Float/popout and browser popup-denial recovery remain unverified in this campaign. The context menu retains these library-supported commands, but no cross-window parity claim is made.
- The matrix is not a screenshot for every individual control state. For menus and drag targets, screenshots are included at the useful intermediate state. For the rest, the audit cites functional evidence and explicitly leaves exhaustive visual state capture as follow-up work.

**Assessment:** Workbench interactions are **8/10**. The newly closed keyboard and intermediate-drag gaps have actual rendered evidence. Full keyboard reordering, sash accessibility, touch-device use, and multi-window dismissal still need independent verification.
