# Fortification friction register

Severity reflects observed workflow impact. Frequency is based on reproduction conditions, with no population estimate.

| ID | Surface and persona | Severity | Reproduction and observed cause | Resolution and replay |
| --- | --- | --- | --- | --- |
| RF-01 | Project saves, multi-tab developers | P0 | Edit the same project in two tabs and save stale state. Whole-workspace writes could overwrite unrelated changes. Reproducible on concurrent writes. | Per-project revision reconciliation and conflict reporting. Storage unit tests cover conflicts and independent changes. |
| RF-02 | Native sync, local developers | P0 | Interrupt a multi-file write. Partial changes could remain without a recoverable record. Reproducible on interruption. | Journal changed files, block operations while pending and require reviewed rollback. Injected interruption and restart tests pass. |
| RF-03 | Native operations, local developers | P1 | Retry after a transport timeout. An unknown outcome could start a duplicate process. Reproducible on retries. | Request IDs, deduplication and ordered observations. Provider contract tests simulate delayed and duplicate responses. |
| RF-04 | Library, returning users | P2 | Search, then navigate to Trash. Invisible Library filters could hide trashed projects. Reproducible with filters. | Trash uses its own unfiltered selection. Browser replay covers search reset and Trash. |
| RF-05 | Library actions, keyboard and mobile users | P2 | Open actions near a viewport edge. Fixed placement could clip actions. Reproducible on short screens. | Measure available space, scroll the menu and restore focus. Browser test covers 320px and keyboard dismissal. |
| RF-06 | Vibe, AI-assisted developers | P2 | Stream a long response. Each update serialized the conversation and could disturb scroll position. Reproducible during streaming. | Throttle local writes and retain scroll intent. Focused composer and draft tests pass. |
| RF-07 | Feedback, beta users | P1 | Production submission returns 503 when server configuration is absent. Reproducible on the production endpoint. | Owner must configure the scoped server-only token and redeploy. Private destination verified; delivery remains blocked. |
| RF-08 | Native execution, local developers | P1 | Same-user filesystem races and unconfined scripts remain possible. Scope depends on local environment. | Keep public native execution disabled. Independent isolation and platform review remain open. |
| RF-09 | Startup, new users | P2 | Development tools loaded with the Studio workspace. Single-run measurements show modest initial transfer improvement after splitting. | Defer views and optional tools. See paired performance evidence. Repeat measurements before setting a performance budget. |

The register records reproduced conditions and remaining risks. Browser automation is not a substitute for feedback from external users.
