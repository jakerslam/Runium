# Preview compatibility investigation

The baseline was Runium 0.28.3 at a9579e2. The earlier
[compatibility tournament](project-compatibility-tournament.md) attempted 24
pinned public repositories through the import and preview UI. Its original
harness could observe a stale preview from the default project. Treat its
rendered text and functional classifications as unverified. The results
below describe targeted follow-up checks. Framework applications still need
their own functional browser tests before they can be called compatible.

| Area | Observed cause | Change and evidence | Remaining boundary |
| --- | --- | --- | --- |
| A1 Source size | The 2 MiB check counted every file, including binary assets and editor-only Markdown. The compiler also reads global styles and configuration outside the selected entry. | Keep the complete project and count browser source separately from data URLs and editor-only Markdown. Bound all encoded content to 16 MiB. Budget tests cover UTF-8, source, assets and unchanged input. | All potential source files still count, including tests. Large monorepos can exceed either limit. No dependency graph is guessed before compilation. |
| A2 Entry selection | An imported project with multiple HTML pages could select a script from a nested desktop example. External-only HTML could also trigger compilation of unrelated build scripts. | Prefer the selected document, then root index.html and public/index.html. Recognize conventional src/main entries for public index templates. Keep external-only documents independent of unrelated scripts. Compiler regression tests cover each case. | Build tools, server code, template substitution and missing submodules are unsupported. |
| A2 Vue aliases | The Vue RealWorld example used @/ imports without a TypeScript paths mapping. | Resolve the Vue convention to src/ when no explicit mapping applies. A compiler test bundles a Vue component through this alias. | The RealWorld archive also lacks a referenced stylesheet. Its complete application remains unverified. |
| A3 Dependencies | An unsupported workspace declaration could prevent an unrelated browser build. | Exclude unsupported declarations from the browser package map and report the dependency when source actually imports it. Tests cover unused and imported workspace dependencies. | Workspace packages need an explicit browser source mapping. Node built-ins and package installation remain unavailable. |
| A4 Preview storage | An opaque iframe cannot synchronously wait for the host to durably save a localStorage write. | The project-scoped asynchronous API acknowledges the host write, and legacy synchronous writes reject before mutation. See [preview storage](../architecture/preview-storage.md). | Existing applications that require synchronous writes need an explicit adaptation. Browser data deletion and eviction can remove acknowledged data. |

## Storage alternatives

The existing sandbox and asynchronous bridge preserve the host boundary.
Allowing same-origin access for a same-origin iframe would expose host
capabilities to project code. A separate origin per project could use native
storage but would require domain isolation, deployment and retention design.
Browser storage partitioning would still affect availability. A synchronous
in-memory shim would acknowledge before host persistence and recreate the
reload loss. No imported source is rewritten automatically.

## Verification

The preview budget and compiler tests exercise the bounded changes using
local fixtures. The targeted Chromium replay imported the Vue RealWorld and
Minimal Notes archives through the UI and exported their source. Vue RealWorld
reported a missing stylesheet. The replay blocks external requests, so CDN
execution and application behavior require separate verification. The
instrumented harness records UI events, elapsed time and ZIP differences.
See [the tournament](project-compatibility-tournament.md) for its limitations.
