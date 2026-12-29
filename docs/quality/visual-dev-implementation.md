# Visual Dev implementation

## Scope and baseline

The work starts at main revision 8592534, release 0.21.0. The existing HTML mapping, source operations, preview bridge and conditional undo provide the foundation. Visual Dev is an experimental fourth workspace for authored HTML and CSS.

Set `VITE_VISUAL_DEV_ENABLED=true` when starting the development server or building an owner review instance. The view is absent by default. The flag is a build setting, and a build made with it exposes the view to anyone who can access that build. Keep review builds within the owner's intended audience. The regular build leaves existing view preferences unchanged.

## Supported workflow

- Open Visual Dev on a desktop or laptop and select an HTML document.
- Select authored elements in the canvas or Layers. Inspect computed values and navigate to the source position in Pro Dev.
- Preview static text, supported attributes, inline styles or an explicit linked stylesheet rule. A shared rule requires acknowledgement. Apply opens a source confirmation showing the file and replacement, then saves through the workspace queue.
- Resize width or height with the canvas handles or arrow keys. Cancel discards the temporary preview. Undo and redo use conditional file changes.
- Insert supported elements into explicit containers, duplicate simple text elements, delete explicit elements or move adjacent siblings separated by whitespace. Structural changes require confirmation.
- Inspect desktop, tablet and mobile viewport sizes, zoom, pan and interact with the application. Panel sizes are saved per project.

The source remains authoritative. The canvas uses an opaque sandbox and temporary instrumentation. Runtime copies that reuse a mapped identity are read only. Preview messages are observations and can be forged by hostile project scripts. Source plans are checked against the current revision and expected source slices before saving. The host does not grant the preview access to storage or credentials.

## Capability limits

| Capability | Status |
| --- | --- |
| Static HTML text and title, class, ARIA label | Experimental |
| Inline CSS properties listed in the inspector | Experimental |
| Simple, unique, top-level linked CSS declarations | Experimental, shared rule acknowledgement required |
| CSS cascade and inheritance | Computed values are read only; matching a rule does not establish that it wins the cascade |
| Structural editing | Explicit closing tags and bounded operations only |
| Runtime elements and framework components | Read only when no authored mapping is available |
| CSS variables, conditional rules, CSS Modules, Tailwind | Editing deferred |
| Free positioning, reparenting, multiple selection, alignment guides | Deferred |
| Images and reusable assets | Use source view; dedicated asset insertion deferred |
| Phone workspace | Visual Dev is unavailable on phone sized screens |

The browser preview can run project scripts in its sandbox. Script changes to the DOM can make a mapping stale. Framework adapters need reliable component and instance identity before editing generated content. CSS rule previews apply the value to the selected element, so the final cascade and other matches may differ.

## Rendered comparison

The selected layout uses compact panels and gives the canvas the remaining width. The [wide panel study](evidence/visual-dev-implementation/study-wide-panels.png) gives controls more room but reduces the canvas at laptop widths. The selected layout collapses panels initially below 1100px.

[Light workspace](evidence/visual-dev-implementation/workspace-light.png) and [Dark workspace](evidence/visual-dev-implementation/workspace-dark.png) show the Responsive landing page starter. The application retains its own colors.

## Review and verification

A separate read only reviewer inspected the foundation and then exercised selection, preview, cancellation and source handoff at 1280 × 800. The review identified stylesheet ownership, copied runtime identities, asynchronous control changes and incomplete computed values. The implementation now checks links, tracks original nodes from the preview head, serializes actions and exposes the additional computed values. Hostile scripts can still forge preview messages. Every save requires confirmation of the actual source replacement, and the workspace rechecks the project after asynchronous revision validation. Structural edits require explicit closing tags and reject ambiguous parser locations.

Focused browser coverage exercises visual edits, shared source continuity, reload, undo, responsive controls, temporary cancellation, panel resizing and runtime copies. Unit coverage includes source offsets, inline declarations, structural changes, linked rules, stale revisions, failed saves and export. 

Release validation passed 604 unit tests with one skipped, the source size ratchet, engineering health checks and the enabled production build. Seven focused browser checks passed against that production build. The first complete browser run had 346 passes, 29 skips and two failures. Both failures passed on isolated rerun. A subsequent full run is in progress. Its initial accessibility check timed out while the application displayed its loading screen and passed on isolated rerun. The release workflow on PR 269 provides the integrated result.

A local development sample at 1440 × 900 measured 4,268 ms from the first Visual Dev click to the counter canvas and 125 ms from a heading click to the inspector. This includes the development server and browser automation under concurrent validation load. It is a single observation, not a performance guarantee.

Owner acceptance, independent review of broader project types and public activation remain outstanding. The build flag stays off for normal releases.
