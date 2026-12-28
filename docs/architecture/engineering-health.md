# Engineering health

## Repeatable checks

Run `pnpm check:health` for the override registry and Node ESM handler checks.
Run `pnpm build` followed by `pnpm --silent health:report > health.json` for the
source graph, dependency inventory and bundle sizes. The report includes
production and development packages, installed licenses, source importers,
static startup references, resolved duplicate versions, static source cycles,
and gzip sizes. The report is generated locally and need not be committed.
Set `RUNIUM_DIST_DIR` to inspect a different build directory.

The static graph follows relative imports and excludes type-only and dynamic
edges from cycle detection. Computed imports, worker URLs and build plugins
need separate review. Initial bundle size follows static imports from the HTML
entry. Deferred assets include other emitted JavaScript, including standalone
workers, and are not a measure of what a particular session downloads. Bundle
sizes are gzip estimates rather than measured network transfers. Package
maintenance status and individual bundle attribution require upstream review
and a build analyzer.

## Runtime boundaries

The runtime currently has a large flat directory. Organize future work around
the existing responsibilities and consumers.

| Area | Responsibilities | Boundary |
| --- | --- | --- |
| Compilation and languages | Transform sources, resolve packages, report diagnostics | Keep UI and navigation outside compiler code. Preserve worker and lazy imports. |
| Filesystem and persistence | Project files, revisions, storage and recovery | Keep editor rendering and provider selection outside storage. |
| Preview | Isolated rendering, lifecycle and diagnostics | Preserve sandbox and origin isolation. |
| Git | Transport and repository operations | Keep server credentials and network policy on the server. |
| AI and MCP | Provider contracts, sessions and authorized tools | Separate inference, agent permissions and project execution. |
| Terminal and debugging | Session commands and inspection | Keep capability checks at execution boundaries. |

Use explicit imports where a barrel would load a heavy toolchain. There is no
requirement to move every module into a new directory. Move one cohesive
boundary at a time, updating worker imports and tests with it. The workspace
component remains the largest module and is covered by the existing size ratchet.

## Dependency review

`docs/architecture/dependency-overrides.json` tracks the active selectors and
observed parents. Introduction dates and advisory mappings are unknown where
recorded as null. Multiple selectors overlap for PostCSS, isomorphic-git,
minimatch and css-what. Review actual upstream ranges and runtime compatibility
before consolidating them. Some forced versions cross a major boundary.

Run `pnpm audit --prod` and `pnpm audit --dev` separately, then use
`pnpm why <package>` to trace each finding. The December 2026 audit reported
two high and four moderate domutils advisories through Cheerio. The affected
operations involve expensive traversal, recursion and feed expansion on
maliciously structured documents. Cheerio is used indirectly by the MJML
browser toolchain, despite having no direct source imports. Removing it broke
the browser build in an earlier attempt. The patched domutils 4.1 line is
outside the current 3.x dependency range, so a forced major upgrade needs
parser and MJML compatibility testing. Treat untrusted markup as a resource
exhaustion risk until an upstream-compatible correction is verified.

See the authoritative advisories
[traversal](https://github.com/advisories/GHSA-42h4-gpjh-8xhf),
[feed expansion](https://github.com/advisories/GHSA-67qx-9g9r-35qr),
[find](https://github.com/advisories/GHSA-qx47-vpjg-465w),
[text extraction](https://github.com/advisories/GHSA-f3vc-4w2g-4762),
[recursive lookup](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj),
and [position comparison](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp).

Prefer small compatible security updates. Inspect lockfile changes, run frozen
installation, audit again, test affected consumers and build before merging.
Review licenses and unexpected new packages in dependency PRs. Do not infer
that every advisory is exploitable through Runium.

## Serverless runtime

The three routes are `api/feedback.ts`, `api/git.ts`, and `api/vibe.ts`.
Feedback validates same-origin POSTs and delegates to the server inbox.
Git validates repository and operation parameters, limits transfers and
uses a 55-second upstream timeout. Vibe exposes provider capabilities by GET
and accepts same-origin POSTs with per-address limits. Provider calls depend on
user configuration. Both gateways enforce origin checks where supplied.

The Vibe ESM import correction is present in main as commit `1ba7214`.
The ESM check transpiles the local route graph and imports each handler in
Node with explicit file extensions. This catches Node resolution errors
that Vite can mask. It does not establish Vercel deployment compatibility
or exercise credentialed provider calls. Verify deployed routes after release.

## Baseline evidence

[The baseline](./engineering-baseline.json) records a local build and unit test
run at commit 11680af. The [generated dependency inventory](./dependency-inventory.json)
lists installed versions, licenses and static/dynamic source importers. Regenerate
with `node scripts/engineering-health.mjs` after a frozen install and build.
The inventory identifies startup source references, which can differ from final
tree-shaken bundle inclusion.

The production audit returned six domutils findings and the development-only
audit returned zero. The largest emitted toolchains are deferred. The baseline
includes duplicate WASM artifacts at different paths; their presence does not
mean both are downloaded on startup. No dependency was removed solely on the
basis of missing imports.

## Acknowledged-operation durability

Never acknowledge successful completion of a persistent operation before the required persistence boundary has been reached. Await transaction completion, surface failures, and test ordinary reload and reopening. Loss or corruption of acknowledged user data is a release-blocking P0. Serious recoverable persistence or workflow failures are P1. Presentation defects have lower priority.

The browser guarantees differ by subsystem. Git uses a revision-checked IndexedDB transaction for its repository entries and association. Project source and metadata use the project save queue and its IndexedDB transaction. Conversation storage uses synchronous localStorage and can fail on quota. Development tasks and other subsystems must be assessed against their own storage contracts. Browser storage can be evicted or cleared, and transaction completion does not guarantee survival of power loss. Keep export and recovery paths available.

Record independent observations, confirmed causes, fixes, regression evidence and retest status in [the durability incident register](../quality/durability-incidents.md).
