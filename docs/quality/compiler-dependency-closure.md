# Browser compiler and dependency review

## Scope

The existing processor registry, extension detection, project-local TypeScript configuration, inline markup processing, ordered traces, source maps, and graph-based reuse remain the implementation foundation. Executable configuration, arbitrary npm scripts and unrestricted Node resolution remain outside the browser runtime.

## Corrections

- TypeScript path resolution now selects the exact mapping or the longest matching wildcard prefix before trying its targets. Broad mappings no longer shadow more specific mappings.
- Tailwind JSON theme settings merge nested color tokens without dropping sibling values. Both the file and UI configuration are validated before merging so an override cannot hide invalid input.
- Dependency inspection recognizes transitive versions in the saved browser lock while still requiring peers to be direct declarations.

## Evidence

Targeted Vitest suites for TypeScript configuration, playground processing, dependency inspection and browser package resolution passed, with 26 tests. Regression cases cover overlapping aliases, nested theme precedence, invalid overridden configuration, and transitive versus peer reporting.

## Boundaries

The browser compiler supports a vetted processor set and declarative Tailwind color and screen configuration. Executable Tailwind plugins and arbitrary config modules are unsupported. Registry metadata and CDN availability affect resolution. Flat browser locks reject incompatible transitive versions rather than emulating npm's nested installation tree.

Tailwind CSS v4 build mode now serializes the browser compiler's decoded map to source-map v3 and embeds it as a UTF-8-safe inline data URL. Imported authored CSS sources and their content are present in the map; the browser scanner exposes detected class names without source offsets, so class tokens in HTML/TSX are not mapped to exact original locations. CSS plus its source map is capped at 4 MiB. Runtime Play CDN mode does not produce a build artifact map. See `e2e/tailwind-build-acceptance.spec.ts` and `src/components/Utilities/playgroundTailwindSourceMap.test.ts`.
