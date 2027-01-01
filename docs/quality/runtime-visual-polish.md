# Workspace console and terminal visual review

## Findings and changes

The light workspace console used fixed pale text on a light surface, making normal log output difficult to read. Structured values used a dark background regardless of the selected theme. Console output now uses the workspace text and surface tokens, with distinct readable warning, error and source-link colors. Rows use subtle separators without a decorative edge.

Terminal session selection now uses the shared neutral selection surface. Session labels and controls follow the workspace palette, while the terminal output surface follows the terminal appearance setting. Selected editor tabs use the same neutral selection treatment.

## Evidence

The [before](evidence/runtime-visual/console-before.png) and [light after](evidence/runtime-visual/console-light-after.png) captures show the same default Counter project in Pro Dev at 1440 × 900. Timestamps differ between runs. The [dark console](evidence/runtime-visual/console-dark-after.png), [light terminal](evidence/runtime-visual/terminal-light-after.png) and [dark terminal](evidence/runtime-visual/terminal-dark-after.png) captures show the corresponding rendered surfaces.

The browser regression checks both themes and a narrower workspace. This is a focused visual correction. It does not establish the full desktop or mobile visual parity targets or replace independent review.
