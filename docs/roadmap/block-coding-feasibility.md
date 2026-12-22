# Block Coding feasibility assessment

Status: **proposed research only; no implementation authorization**. Reviewed 2026-12-22 against current Blockly, MakeCode/PXT and educational language documentation.

## Question

Can a block interface represent a useful subset of Runium work without corrupting handwritten code, requiring a separate proprietary project format, or implying that arbitrary JavaScript/Python can be edited as blocks?

## Foundation comparison

| Foundation | Useful capabilities | Source transition model | Limits / licensing |
| --- | --- | --- | --- |
| Blockly | Browser block editor, connections, toolbox, custom blocks, serializers and generators for JS, Python, Lua, Dart and PHP | App author writes each block generator. Core does not convert arbitrary text into blocks. | Apache-2.0 core. Host must provide parser, runtime, language definition, persistence and debugging. |
| Microsoft MakeCode/PXT | Blockly, Static TypeScript/Python, target-specific block APIs, simulator and target compilation | Deliberately constrained language and converter. Unsupported syntax can be shown as grey opaque JavaScript blocks and preserved on switch back. | MIT PXT; target repos differ. It is not general TypeScript/JavaScript round-trip compatibility. |
| Scratch editor | Mature educational categories, events, stage/sprite feedback and project lifecycle | Its own block language/runtime and project model | Current editor monorepo has package-specific AGPL/Apache licenses; old scratch-gui repo archived. Not a direct Runium source adapter. |
| Snap! | Rich visual language and user-defined blocks/procedures | Its own visual language/runtime | AGPL-3.0 system; not a general source conversion library. |
| Node-RED | Flow graph, custom nodes, event/data runtime and function nodes | JSON graph is primary representation; not general code round-tripping | Apache-2.0; requires Node.js runtime. Better reference for domain-specific flows than source blocks. |

## Feasibility by Runium use case

- **JavaScript, bounded subset:** Plausible. Define grammar for literals, variables, calls from a documented Runium API, conditionals, loops, functions and selected browser events. Choose Blockly or a comparable block language for the UI, then generate canonical, formatted JavaScript.
- **Python, bounded subset:** Possible only as a second language implementation with its own grammar/generator, diagnostics and runtime compatibility. Blockly can generate Python but does not provide source parsing or Runium’s Python runtime semantics. Do not advertise Python block parity from the existence of a generator.
- **Source-to-block conversion:** Not provided by Blockly. MakeCode’s conversion works because it controls a static subset, block syntax and converter. A Runium parser must either convert supported constructs exactly, represent unsupported spans as locked/opaque blocks, or keep the text view read-only for that file.
- **Handwritten source preservation:** Keep original source as a canonical file, parse and annotate supported ranges, and store block workspace metadata separately or in a portable sidecar. Preserve comments and unknown syntax. If blocks and source disagree after manual edits, detect the stale workspace and ask the user to regenerate/reconcile; never overwrite source silently.
- **Round-trip fidelity:** Define semantic, textual and formatting fidelity separately. A block-to-code round-trip can preserve behavior while changing formatting; an arbitrary source-to-block round-trip is a much stronger claim and is unlikely outside the supported subset.
- **Custom blocks and application events:** Define versioned block API contracts that map to visible, testable runtime functions. Event blocks should correspond to a documented set of DOM or Runium events; arbitrary event callbacks remain text/opaque.
- **Runtime tools:** Generated code should run in the same isolated preview/runtime as source code and feed the existing Problems/Output/preview surfaces. A separate block runtime would create split behavior and debugging.
- **Educational exercises:** Valuable only if user research identifies learners/teachers as a recurring audience. Tutorials, validation and incremental unlocks carry a meaningful ongoing product/content burden.

## Proposed architecture if demand is demonstrated

1. Define a versioned Runium Block Language specification: node types, inputs, scopes, type rules, API calls, events, serialization and generator versions.
2. Implement deterministic block-to-JavaScript generation for the smallest useful subset and compile it through the existing browser runtime.
3. Store a workspace serialization and hash of the source it represents. On source edits, mark the workspace stale and offer safe reparse only if the adapter can prove supported conversion.
4. For unsupported constructs, use an opaque protected text item with source span and round-trip-preserved text; allow moving/copying only where semantics are maintained. Do not present it as an editable block.
5. Show generated-source preview, file changes and diagnostics. Save through the same project history and revision system.
6. Add Python or more JS constructs only after a separate fixture suite shows fidelity and user value.

## Lycium interoperability option

Block Coding could optionally connect to Lycium through a portable, versioned adapter contract: project-relative file paths, source snapshots, supported block schema/version, generated output, diagnostics and event/runtime API identifiers. The contract should work without Lycium; Lycium can implement it independently. No shared database schema, private imports, or required Lycium service should be introduced. Interop has no committed implementation status.

## Bounded tournament proposal

After roadmap gates pass, compare a Blockly JS subset, a MakeCode/PXT-style converter strategy, and the current code-only baseline on the same fixtures. Include hand-authored code, comments, types, async/DOM events, edits made in each mode, stale source, parser failure, undo/reload and preview execution. Report exact parse coverage and source preservation. An implementation requires explicit approval after evidence review.
