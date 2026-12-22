# Workspace view customization specification

Status: **future design specification only; not scheduled or approved for implementation**. The current workspace has Simple Dev, Advanced Dev and Vibe Code. This proposal applies only if user evidence shows that additional views make the selector hard to manage.

## Placement and entry point

Place an ellipsis button immediately beside the development-view selector. Give it an accessible name such as “Customize views.” Its menu opens a compact panel with a heading, clear keyboard focus, visible state and a Restore defaults action.

## User tasks

1. Show or hide a view.
2. Reorder visible views using accessible move controls; drag may be an additional pointer shortcut.
3. Choose the preferred initial view when opening a project.
4. Restore the default visibility/order/initial view.
5. Open a hidden view from the customization surface without losing project state.

## Rules

- Never allow all available views to be hidden. If a user tries to hide the last visible view, keep it visible and explain why.
- Hidden views remain available from the menu and do not discard source, preview, editor, project or history state.
- If the preferred initial view is hidden or unavailable for a project, use the next configured visible view and explain the fallback.
- Changes take effect immediately, with an undo/restore path for accidental changes.
- Default state shows a small set appropriate to the product; optional advanced views can start hidden only after the product owner approves their existence and default audience.

## Persistence and data model

Persist preferences at user/workspace level, separate from project source. For the current no-account product, the natural scope is the current browser profile. Cross-device synchronization requires a future account/sync decision and is not implied here.

Use stable view IDs rather than labels. Store visible IDs, order, preferred initial ID and a schema version. On missing/renamed IDs or invalid values, apply a safe default without hiding every view. Do not store transient selection, project or editor state in view preferences.

## Accessibility and responsive behavior

- Button and menu work with keyboard only; Escape closes and returns focus to the ellipsis.
- Announce checked/hidden state, position and move result to assistive technology.
- Provide Move up/Move down controls in addition to drag reorder.
- Keep the menu within viewport bounds on narrow screens and do not cover the only active project action.
- Ensure hidden views are discoverable without relying on color or icon alone.

## Acceptance criteria for a future implementation

- A user can hide/reorder/change default and restore all defaults with visible controls and keyboard interaction.
- A last visible view cannot be hidden.
- Projects, unsaved source, preview and history remain intact through every visibility change and hidden-view open.
- Invalid persisted data recovers to valid defaults.
- Preferences are user-level, not silently committed to source or synced to another device.
- Product copy makes clear that view availability and support vary by project/runtime.

This specification does not authorize adding Visual Design or Block Coding. View customization is a separate proposal and should be reconsidered only when the number of approved views creates demonstrated navigation friction.
