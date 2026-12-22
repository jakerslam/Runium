# Block programming references

Reviewed 2026-12-22. Block editors are languages, not just drag-and-drop canvases. Their generators, parser coverage, runtime, and behavior on unsupported text determine whether they can coexist with handwritten source.

## Blockly

- **Product / official sources:** [Blockly](https://developers.google.com/blockly), [docs](https://docs.blockly.com/), [custom blocks](https://docs.blockly.com/guides/create-custom-blocks/overview/), [serialization](https://docs.blockly.com/guides/configure/serialization/), [current repository](https://github.com/RaspberryPiFoundation/blockly).
- **Repository / license:** Public, Apache-2.0. The repository moved from Google to Raspberry Pi Foundation; old google/blockly URLs redirect. Check the separate samples/plugins and versions before adoption.
- **Capabilities and architecture:** Browser library for defining a block language/editor. Apps define block shapes, connections, toolbox, serializers and per-language generators. Current docs list built-in code generation for JavaScript, Lua, Dart, PHP and Python; runtime execution is the host app’s job.
- **Interaction and visual strengths:** Typed/interlocking connections prevent many syntax errors; categories/toolbox and workspace provide a clear browse-compose surface. Custom blocks support domain-specific vocabulary.
- **Limitations and infrastructure:** Blockly does not parse arbitrary source into blocks automatically. Every output language needs generators for every supported block. Editing block semantics, serialization and execution require host code. It is a library, not a complete learning product or runtime.
- **Reusable implementation / Runium lesson:** Apache-2.0 core is a viable candidate for a bounded JavaScript block language. Start with an explicit supported subset and generated-source fixtures; preserve original text when parser coverage is absent.
- **Evidence / confidence:** Official docs and current repo directly support architecture, generators, serialization and license (**high**).

## Microsoft MakeCode and PXT

- **Product / official sources:** [MakeCode](https://makecode.com/), [PXT repository](https://github.com/microsoft/pxt), [language docs](https://github.com/microsoft/pxt/blob/master/docs/language.md), [JavaScript block behavior](https://arcade.makecode.com/blocks/javascript-blocks), [Python docs](https://github.com/microsoft/pxt/blob/master/docs/python.md).
- **Repository / license:** Public PXT framework, MIT. Individual MakeCode targets and hardware simulators are separate repositories; review them independently.
- **Capabilities and architecture:** PXT uses Blockly and a constrained Static TypeScript programming model. It provides Blocks, Static TypeScript and Static Python paths for supported targets, target-specific blocks/simulators and compilation. PXT can preserve some unsupported JavaScript as grey, opaque blocks and convert it back to text.
- **Interaction and visual strengths:** One application supports a staged move between block and textual views with a defined educational language subset and a simulator. Target-specific block APIs expose concrete hardware/domain actions.
- **Limitations and infrastructure:** It is not arbitrary TypeScript/JavaScript round-tripping. Unsupported constructs can become opaque blocks; the supported subset, language converter and target libraries are central to fidelity. Code output depends on the target compiler/runtime.
- **Reusable implementation / Runium lesson:** Study the converter, type discipline, opaque-block preservation and educational progression. If Runium ever offers blocks, adopt a bounded language subset and keep unsupported text intact and visible; don't promise general source-to-block conversion.
- **Evidence / confidence:** Official PXT docs and repository directly state language subset, conversion and grey-block behavior (**high**).

## Scratch

- **Product / official sources:** [Scratch](https://scratch.mit.edu/), [editor monorepo](https://github.com/scratchfoundation/scratch-editor), [legacy GUI repository](https://github.com/scratchfoundation/scratch-gui).
- **Repository / license:** Current editor monorepo says most packages use AGPL-3.0-only while scratch-blocks uses Apache-2.0. The old scratch-gui repository is archived and moved; do not use it as the current repository. Confirm package-specific terms and Scratch trademark/media rules.
- **Capabilities and architecture:** Educational block environment centered on sprites, stage, events, animation and sharing. Current source is split into editor packages; scratch-blocks is built on Blockly.
- **Interaction and visual strengths:** Palette, script workspace and visible stage form a low-barrier learn/run loop. Events and immediate visual feedback make program behavior tangible.
- **Limitations and infrastructure:** Scratch’s domain language/runtime and community project format are not a general web application source language. Community/cloud operation needs Scratch services. AGPL and branding terms are materially different from permissive libraries.
- **Reusable implementation / Runium lesson:** Use as an interaction and pedagogy reference, not a direct source-integration foundation. The legacy repository is archived; new investigation should start at the editor monorepo. Licensing needs a specific review before reuse.
- **Evidence / confidence:** Official repo links verify migration and package-level license split; product capabilities are visible/documented (**high**).

## Snap!

- **Product / official sources:** [Snap!](https://snap.berkeley.edu/), [manual](https://docs.snap.berkeley.edu/blocks-scripts-and-sprites/), [source description](https://snap.berkeley.edu/source), [IDE repository](https://github.com/jmoenig/Snap), [cloud repository](https://github.com/snap-cloud/snapCloud), [terms/license explanation](https://snap.berkeley.edu/tos).
- **Repository / license:** The IDE repository identifies AGPL-3.0-or-later; cloud backend is a separate repository and license must be checked before reuse. AGPL is a strong copyleft obligation for modified network-served versions.
- **Capabilities and architecture:** Browser visual language/environment with blocks, user-defined procedures/blocks, lists and concurrent scripts. The language and evaluator are part of the application, rather than an adapter that emits general JavaScript for existing projects.
- **Interaction and visual strengths:** Strong abstraction and first-class composition ideas, expressive custom blocks and learner-oriented manipulation.
- **Limitations and infrastructure:** Not a drop-in source editor for existing application code. Cloud sharing/accounts are separate from the local editor. AGPL is a significant reuse constraint for a proprietary or differently licensed host.
- **Reusable implementation / Runium lesson:** Study block vocabulary and progressive learning only unless a specific AGPL-compatible architecture is approved. Do not treat “open source” as permission for unrestricted embedding.
- **Evidence / confidence:** Official project source and terms pages support license and product model (**high**).

## Node-RED

- **Product / official sources:** [Node-RED](https://nodered.org/), [about](https://nodered.org/about/), [projects](https://nodered.org/docs/user-guide/projects.html), [flows](https://nodered.org/docs/user-guide/editor/workspace/flows), [repository](https://github.com/node-red/node-red).
- **Repository / license:** Active OpenJS Foundation project, Apache-2.0.
- **Capabilities and architecture:** Browser flow editor for wiring event-driven nodes; JavaScript function nodes; Node.js runtime; JSON flow export/import; optional Git-backed projects; deploy flows to runtime.
- **Interaction and visual strengths:** The canvas expresses data and event flow directly. A palette, connected nodes, named flows and one-click deploy form a consistent domain-specific UI.
- **Limitations and infrastructure:** It models workflows/IoT integration, not general control flow for source files. Execution requires a Node.js runtime and installed node modules; deploying can affect live systems. Project credentials require protection.
- **Reusable implementation / Runium lesson:** Useful reference for custom visual nodes over a known runtime API, event debugging and portable graph data. It does not solve JavaScript round-trip editing; adding a flow view would be a separate domain proposal.
- **Evidence / confidence:** Official docs and repository directly support the runtime model and license (**high**).
