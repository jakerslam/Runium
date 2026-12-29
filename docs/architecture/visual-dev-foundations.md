# Visual Dev foundations

## Authority and integration

One `SandboxProject` remains authoritative. Simple Dev, Pro Dev and Vibe Code
share its files and IDs; Git uses ordinary file diffs. The preview compiler
produces derived artifacts. Visual Dev adds no project format or native
permissions. See [view integration](view-integration.md).

| Existing infrastructure | Use and boundary |
| --- | --- |
| `codeStudioFilesystem` | File IDs survive moves; path changes can repair local references. |
| `codeStudioRevision` | SHA-256 of authored project state; derived compilation fields excluded. A rename or unrelated change invalidates a visual reference conservatively. |
| `codePlaygroundCompiler`, `CodeStudioPreviewSurface` | Existing compiler, sandbox and preview lifecycle; compiler maps help locate script errors, not arbitrary DOM nodes. |
| Preview inspection bridge | Existing inspection observes DOM; it does not establish source ownership. Visual bridge is opt-in in the development harness. |
| `codePlaygroundStorage`, `useLocalProjectPersistence` | IndexedDB save queue and baseline conflict detection; acknowledge only after the save resolves. Lazy file bodies remain untouched. |
| `codeStudioUndo` | Conditional inverse of affected files; unrelated file changes survive, conflicting changes reject reversal. Editor undo remains local to its editor. |
| MCP, Vibe proposals, Git | Existing authorization and review paths remain authoritative. No visual mutation tool is exposed. |

## Derived source mapping

`visualDev/html.ts` uses parse5 locations in UTF-16 offsets, matching JS
string slicing. Explicit HTML start tags receive temporary attributes in a
copy of the source. References carry project, file ID, path, project revision,
build ID, source range and source hierarchy. Implicit browser nodes, foreign
namespaces, scripts, styles, templates and frames are not editable. Duplicate
attributes and instrumentation collisions reject the map. A key is valid only
within its build and revision. Moves, edits, project switches and rebuilds
require reselection. Runtime scripts can clone attributes; a key is an
observation, never proof of authority or a persistent instance identity.

The adapter does not serialize the document. Text, supported attributes and
one bounded duplication use source ranges. A plan is a list of expected
original slices and replacements. Application validates bounds, identity and
nonoverlap, then edits from the end of each file. HTML entities are escaped for
text and attributes. Structural movement and arbitrary component edits are
unsupported.

## Styles and provenance

PostCSS locates declarations without serializing a stylesheet. The initial
adapter requires an explicitly selected simple selector, unique top-level
rule and declaration, and acknowledgement of shared impact. It checks the
selector against authored markup. Conditional rules, important declarations,
complex selectors and variables are rejected. Computed values and box
information are observations, not ownership evidence. This is an explicit
rule edit, not a computed cascade winner. Inline styles, inheritance, external
styles and design tokens need separate provenance and intent before editing.

## Preview and geometry

The development harness uses the existing `buildSandboxedSrcDoc` output and
`sandbox="allow-scripts"`. Instrumentation is inserted only in the derived
preview. Design mode intercepts clicks; interaction mode restores ordinary
behavior. The bridge sends bounded observations with session and build IDs.
The host checks the frame window, message type, shape and current map. A
malicious preview can forge observations from its own window; it cannot
authorize a save. The host plans against current source and requires explicit
application of the displayed edit.

Rects are iframe viewport CSS pixels; the overlay is in the frame wrapper,
clipped to its viewport, with pointer events disabled. Scroll and resize
refresh selection geometry. DPR and scroll offsets are reported separately;
no device-pixel conversion is needed for CSS overlays. Zoom or transformed
canvas containers require an explicit coordinate transform before adoption.
Source hierarchy is derived from the map and expanded on demand in the
harness. Dynamic runtime hierarchy and alignment guides remain future work.

## Transactions and durability

`VisualTransaction` holds temporary plans outside project storage. Preview
adjustments are reversible in the iframe. Cancel discards the plan and resets
the preview. Commit reloads current source, checks the base revision, applies
validated edits and awaits the host persistence callback. Only then is a
bounded undo record added. Undo and redo use the existing conditional file
inverse and await persistence. Failed saves are reported; no automatic
rollback overwrites newer work. The harness saves via `saveSandboxProjects`
with the current baseline, so cross-tab conflicts reject. The normal workbench
save queue and checkpoints remain the intended production integration.

## Adapters and future integration

HTML/CSS is the only implemented adapter. Future JSX adapters need Babel or
TypeScript locations, component and instance identity, repeated render
handling, props and CSS Modules provenance. Tailwind requires authored class
expressions and variant/token intent; compiled CSS is not an edit target.
Vue, Svelte, Solid, SSR and CSS-in-JS require independent source adapters.

A future view should use the existing view loader, profile visibility,
commands, tokens, project state, preview and layout persistence. Layers,
canvas, properties, viewport controls, source navigation and shared history
belong in that view. No public registration is made here. MCP and Vibe Code
can later carry bounded source references and propose the same deterministic
operations through their existing permission and review paths.

## Trust boundaries

Source and preview scripts are untrusted. The host never reads iframe DOM
directly or grants same-origin access. Protected paths, stale revisions,
unloaded files, oversized ranges and unsupported edits are rejected.
HTML mapping is limited to 500,000 UTF-16 units and 5,000 elements. Preview
messages contain bounded geometry and style fields, not host storage or
conversation data. Native execution remains unchanged. Future native previews
need a separate threat model and authorization review.

## Experimental design workspace

The development-only `/__visual-dev/workspace` route opens the same local project
authority as Pro Dev. The library's project details provide a development-only
entry point. Production builds do not expose the workspace. Public activation
requires the separate owner and security acceptance described in the parity
roadmap.

The canvas is a transformed host surface containing an opaque sandboxed iframe.
Zoom and pan are editor coordinates and do not change the authored viewport.
The viewport selector changes the actual iframe width. The bridge reports
bounded browser geometry and computed styles. The host treats all reports as
untrusted, resolves source references against the current HTML map, and plans
each edit against the current project revision. Static HTML is the only editable
mapping in this milestone. Runtime-generated nodes, SVG internals and JSX remain
outside this adapter.

Inspector changes write validated inline CSS longhands on selected authored
elements. Multi-selection plans are combined into one transaction and reject
overlapping edits. Insertion adds a normal-flow HTML child to supported explicit
containers. Move uses a CSS transform, preserving document flow, and only
supports untransformed elements or the workspace's own translation/rotation
format. Resize writes width or height. Existing complex transforms remain
read-only for direct manipulation. The browser cascade can override or affect the
result of inline styles, and computed values do not identify the winning source.

Pointer feedback is temporary. A completed gesture commits one operation after
revision validation and awaits the shared IndexedDB save. Undo and redo use the
shared conflict-aware file operation helpers. Other open workspaces are notified
after the save completes. Selection restoration uses source offset adjustments
and a fresh mapping. Undo and redo currently clear selection.

This milestone does not implement arbitrary CSS provenance, responsive rule
editing, constraints, vector path editing, component mapping or collaborative
editing. The derived geometry is never persisted as a second project document.
