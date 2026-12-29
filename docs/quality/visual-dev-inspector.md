# Visual Dev inspector refinement

The Properties panel groups supported inline edits into Layout, Typography, Content, Appearance, Border and Effects. Editing a field previews the change on blur or Enter. Apply opens the source confirmation and saves through the existing project queue. The source and text controls remain available under the inspector disclosure for authored stylesheet rules and attributes.

Layers follows the rendered DOM where available. Elements without a reliable authored source mapping are labeled read only. Framework source editing remains deferred until a JSX adapter can identify individual source instances safely. The canvas uses a contrasting workspace surface and the status bar shows the selection, viewport, zoom and operation state.

## Studio Atlas

Choose **Studio Atlas website** when creating a project to explore a responsive HTML, CSS and JavaScript site. The project includes navigation, an architectural hero, a filterable project grid and a studio section. The artwork uses CSS and requires no external assets.

[Workspace screenshot](evidence/visual-dev-implementation/studio-atlas-inspector.png)

## Verification

The focused browser suite covers contextual text editing, source confirmation, persistence after reload, interactive filtering, source handoff, structural edits, resizing and accessibility in both themes. The TypeScript check and source size limit also pass.

Edits to a property create an inline style by default. Use Source and text editing to choose an authored stylesheet rule and acknowledge its shared impact. Runtime elements, framework instances and complex CSS remain read only where source ownership is uncertain.
