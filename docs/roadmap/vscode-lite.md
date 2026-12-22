# Advanced Dev scope and candidate work

This page records the current Advanced Dev boundary. The [CodePen 2.0 parity matrix](../parity/codepen-2.md) is authoritative for implemented capabilities; the [multimodal development roadmap](multimodal-development-vision.md) owns strategic status and expansion gates.

## Current scope

Advanced Dev is a browser workbench with project navigation, CodeMirror 6, editor groups, search, Problems, build output, terminal, Git and preview surfaces. It follows familiar IDE interaction conventions but does not provide a VS Code extension host or full desktop language/runtime environment.

Formatting and selected JavaScript/TypeScript, Python, CSS/HTML and SQL diagnostics are implemented for documented browser-safe subsets. Do not restate these as unimplemented ESLint/Stylelint workers. Also do not imply full ESLint or Stylelint rule compatibility; see the [parity matrix](../parity/codepen-2.md) and [formatter/diagnostics assessment](../formatter-diagnostics-assessment.md).

## Candidate work, not committed roadmap

- Improve type information for installed browser-compatible packages where a clear need and safe type source are demonstrated.
- Improve the in-browser debugger only against a recurring supported workflow.
- Consider remote or WebContainer execution only as a separate runtime decision with named costs, browser support, security boundaries and lifecycle behavior.

Each item remains a candidate until user evidence, feasibility, maintenance and cost are reviewed. Full Node.js builds, arbitrary npm lifecycle scripts and a full VS Code extension ecosystem remain deferred in the current parity record.
