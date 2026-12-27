# Lazy project hydration

## Behavior

Studio opens projects with at least 200 files from canonical metadata. It loads the selected file at startup and other files when opened. Smaller projects retain the existing eager loading path. Unopened files carry an explicit unloaded marker in memory and never represent empty source on disk.

Clean, non-visible editor bodies can be released when the 16 MiB or 64-file budget is exceeded. Dirty and visible files remain protected. A revision-scoped 16 MiB cache serves file reads. Storage transactions check the project revision before reading uncached bodies and preserve unopened files when saving.

Project search reads bodies in batches of up to 128 without filling editor state. Search remains cancellable. Filename search needs only metadata. The result limit is 2,000 matches.

## Project-wide operations

Run, replacement review, source export, snapshots, templates and MCP operations load the full project when required. Large projects initially stop automatic preview until Run is selected. Language queries materialize code and JSON inputs separately from editor state. Project-wide diagnostics wait for full source. Once a project-wide operation loads all bodies, the current implementation retains them until the project is reopened. Native execution requires full source.

Workspace backups flush pending edits and read complete stored projects. The existing database schema remains compatible. Older tabs do not consume partial broadcast messages. New tabs reload committed projects on receipt and retain conflict protection.

## Verification

The browser regression in `e2e/lazy-project-loading.spec.ts` imports a ZIP with more than 200 files, reloads, verifies that startup and search avoid whole-store body reads, edits a file, reloads, opens a previously unopened file, and checks the exported ZIP for unchanged source. Cache tests cover revision isolation, eviction and dirty-file protection.

## Remaining work

Language queries currently load all code and JSON inputs. Project-wide operations can still require full hydration. MCP requests materialize a detached full-source snapshot to preserve revision identity and approval checks, while unopened files remain unloaded in the editor. Future work can resolve language dependencies and agent file reads independently. Automatic history snapshots periodically load full source for the existing deduplicated history format. Large-project preview and language responsiveness need end-to-end profiling under representative repository workloads.

## Interaction measurements

The [new Chromium run](../../benchmarks/finalization-storage/interaction-lazy-hydration.json) uses the existing synthetic interaction harness, with frame-gap and heap sampling added. Run it against a Vite development server with `RUNIUM_BENCH_URL` pointing to its origin. The harness seeds an isolated browser context and exercises Explorer, Quick Open, editing and autosave through the UI.

| 10,000 files, 250 MiB | Earlier recorded run | New run |
| --- | ---: | ---: |
| Explorer | 8,170 ms | 1,324 ms |
| Open last file | 16,493 ms | 411 ms |
| Edit and save | 17,243 ms | 751 ms |
| Import cancellation | 2,016 ms | 66 ms |

The new run sampled a maximum frame gap of 217 ms and peak JavaScript heap of 139,534,259 bytes. These are single runs on the local machine, including automation overhead. The earlier run did not record heap or frame gaps in this artifact. The benchmark does not establish production latency or a statistically controlled speedup.
