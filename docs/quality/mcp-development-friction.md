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

## Campaign III

| Priority | Workflow and evidence | Root cause and resolution | Remaining constraint |
| --- | --- | --- | --- |
| P1 | E imported the full baseline ZIP after standard import rejected its size | Source-only profile retains up to 2,000 selected files with separate compressed, expanded and metadata limits. Browser benchmark imported 529 files. | Binary assets and generated files are omitted. Full Node execution remains unavailable. |
| P1 | E could not export changes through a dedicated tool | export_files reuses the source ZIP implementation. A bounded 128 KiB export was exercised through MCP and saved by the harness. | Larger exports require the graphical export path. |
| P2 | E inspected source through repeated reads | query_symbol reuses the TypeScript worker for definitions, references, symbols and hover. A browser MCP protocol test verified symbol discovery. | Queries are limited to safe JS/TS and JSON files and a bounded project size. |
| P2 | A, B and D needed repeatable build and test steps | Project-local workflow definitions run through the shared engine and MCP. Actual agents invoked run_workflow and inspected results. | Browser runtimes and cancellation retain their existing limits. |
| P2 | B used browser-compatible Tailwind | Existing package resolution supported the dashboard. The agent reported a development-only runtime warning. | General npm and native addons remain unsupported. |
| P2 | External agent setup requires a checkout and repeated pairing after refresh | Private local package, copyable commands and doctor verification reduce installation steps. | Refresh, restart and project switching require explicit pairing. Sessions expire after one hour. |

The existing TypeScript service supports project-wide navigation and references. Package status and resolution remain in the Packages panel and build diagnostics. Preview inspection remains bounded to semantic summaries. No unrestricted browser interaction or host shell was added. The tested sessions showed no P0 permission failure, which does not establish complete security coverage.

## Dec 28 targeted editing

| Priority | Task and evidence | Resolution | Remaining constraint |
| --- | --- | --- | --- |
| P1 | Actual Lycium Pearson correlation correction required transmitting the complete `DataUtilityModel.ts` to change one expression. Exact pinned source (`fc45be2c4c58591267efaa9b5ae876d99d132473`): previous proposal JSON 10,599 bytes; exact replacement proposal JSON 299 bytes (97.18% less). | `propose_text_replacements` reuses unique literal matching from Vibe Code, then submits the resulting full-file proposal through the existing revision/approval/credential checks. | A paired workspace and existing safe-file size limits still apply. Full monorepo execution, upstream integration and remote publication remain separate boundaries. |

The two new regression tests fail on the prior tool registry and pass with the new operation. They cover stale revisions, review/read permissions, precise preservation of unchanged text, multiple edits, ambiguity, missing fragments, protected paths, credential-like output and atomic rejection. The existing full-file API remains available. No scope, host or remote-push privileges change.

## Dec 31 scoped Lycium development replay

| Priority | Task and evidence | Resolution | Remaining constraint |
| --- | --- | --- | --- |
| P2 | Public Runium scoped ZIP intake, paired MCP read/edit, three red-to-green tests, recovery checkpoint and byte-reconciled source export succeeded on a real Lycium development slice. The subsequent `get_git_status` failed on the initial archive without a Git HEAD: `Could not find HEAD. Start the companion and pair Runium.` The companion had already been paired and the request reached the workspace. | Preserve the exact JSON error reported by the loopback companion, including registration, application and permission errors; append the start/pair hint only when the client cannot obtain a valid companion response. No Git initialization, writes, pairing, permissions or retry behavior change. | Uninitialized Git repositories still need explicit initialization in Runium; whole-monorepo build/release remains outside this scoped replay. Companion source and immutable 0.8.0 package regression are covered; the deployed browser's updated download link and public replay require subsequent production verification. |

A process-level MCP regression drives the actual stdio companion client against disposable loopback HTTP responses for registration denial, the observed missing-HEAD error, permission denial, successful subsequent reads and genuine transport failure. The prior source fails its assertions; the corrected source passes. The fixture exercises error propagation, not a browser Git implementation.

The immutable private 0.8.0 package was built from the existing locked companion dependency set, checksum-verified, installed offline into a disposable directory, and replayed using its installed executable. Version and doctor report 0.8.0 and 65 available tools. The archive retains the same third-party notices as 0.7.0. No prior package was overwritten.

## Jan 1 bounded release handoff

| Priority | Workflow and evidence | Resolution | Remaining constraint |
| --- | --- | --- | --- |
| P1 | Exporting a single unopened source from a 3,000-file lazy workspace through MCP invoked full detached hydration of every project body. The new regression reproduced this failure without any change to source. Scoped Lycium release handoffs also needed a separate workspace-info request and external hashing to associate the ZIP bytes with their pinned import. | Read only requested bodies through the existing per-file loader; preserve credential/path, byte, permission and stale-workspace guards. Include per-file and ZIP SHA-256 hashes and existing scoped-source provenance in the result. Legacy hosts without targeted reads retain the detached-snapshot fallback. | Upstream reconciliation, remote Git and full native execution are still separate; no limits or permissions were widened. |

Regression coverage includes 3,000 lazy bodies, byte-exact Unicode/BOM/CRLF, protected content and invalid paths, concurrent changes and revoked permissions, plus the existing selected ZIP protocol. The `RUNIUM_MCP_LARGE_PROJECT=1` SDK replay in `scripts/verify-local-mcp.mjs` verifies the manifest against independently decoded archive bytes and counts IndexedDB reads before and after export. `RUNIUM_MCP_LARGE_PROJECT_SIZE=3000` exercises a larger disposable fixture. The result is selected-source export provenance, not a Git patch or full-workspace snapshot.

Local SDK replay on the patched `c93a6a6` baseline imported a disposable 3,001-file ZIP, saved/reopened it and exported the unopened `bulk/file-204.txt` through authorized MCP. Independent ZIP decoding and per-file/archive SHA-256 checks passed; instrumentation observed **zero whole-project reads and one selected file-body read**. The original 3,000-lazy-file model test failed by requesting full hydration. Hosted main revision `c93a6a6` also failed two release browser fixtures because the new provider availability GET reached POST-only mocks. The fixtures now explicitly handle the GET, preserve POST assertions and provider retry/approval checks; both targeted browser scenarios pass locally. This does not change OmniRoute behavior, account authorization or inference access.
