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

The browser compiler supports a vetted processor set and declarative Tailwind color and screen configuration. Executable Tailwind plugins and arbitrary config modules are unsupported. Registry metadata and CDN availability affect resolution. Flat browser locks reject incompatible transitive versions rather than emulating npm's nested installation tree. Source maps and intermediate traces depend on the processor; the generated Tailwind CSS does not provide source maps.
