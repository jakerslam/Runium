# MCP development friction

Priority reflects observed work in this pilot. Frequency is within the eight sessions, not a population estimate.

| Priority | Task and evidence | Available and invoked | Constraint and inconvenience | Solution | Complexity | Frequency | User value |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | G could not place components in new folders | File proposals and apply | Text writes require an existing parent. Agent kept modules at root | Apply creates validated parent directories atomically with the proposal | Small | G | High |
| P1 | E could not import the complete Runium archive | ZIP import and file reads | 10 MiB compressed/expanded and 512 entry bounds; full archive was 11 MiB and 662 entries | Keep limits, use a source subset or design an explicitly bounded multi-part import | Medium | E | High |
| P1 | E could not run full repository tests | Discovery, tests, diagnostics | Browser lacks general Node, shared memory and all dependencies. Selected standalone test ran | Improve supported browser test diagnostics and document compatibility; a full runtime needs a separate product decision | Large | E | High |
| P2 | A, B, F and G checked console without visual structure | Preview status and console | No semantic preview tool exposed to MCP | Reuse sandbox DOM inspection through bounded development-only `inspect_preview` | Small | 4/8 | Medium |
| P2 | H needed approval to remove old root files | Delete proposals and apply | Deletion always requires user review, so the unattended run left proposals pending | Preserve approval. Show clear pending status and tell clients how to resume | Small | H | Medium |
| P2 | B and H used browser package resolution | Build, diagnostics, tests | Browser-compatible packages work within resolver limits. H replaced CDN Tailwind with project browser package | Surface resolution and cache status in diagnostics | Medium | 2/8 | Medium |
| P3 | No agent screenshots or interaction | Console and preview status | Sandboxed iframe prevents unrestricted control | Use bounded DOM summaries first. Consider consented screenshots only with evidence of need | Medium | 4/8 | Low |

No P0 security failure was observed. These trials do not establish that all projects or concurrency cases are safe.
