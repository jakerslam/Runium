# Large project limits and recovery

Limits are application safety budgets, not universal browser limits. See
`src/runtime/codeStudioImportPolicy.ts`, `codeStudioPreviewBudget.ts` and
`workspaceBackup.ts` for enforcement. Preserve the source and offer a recovery
path when a limit is reached.

| Surface | Bound or behavior |
| --- | --- |
| Folder import | 12,000 selected files, 256 MiB; default generated directories excluded. Sensitive paths require explicit review. |
| ZIP import | 20,000 entries, 128 MiB compressed, 256 MiB expanded; source selection limited to 12,000 files. Metadata is bounded separately. |
| Browser preview | 2 MiB source and 16 MiB total encoded content. Large projects remain editable even if preview is unavailable. |
| Project backup | 50 MiB workspace backup limit. This is separate from source ZIP export. |
| Browser persistence | IndexedDB quota and browser eviction policies apply. Await durable transactions; report failure. |
| File tree and search | Client-side project data; scale measurements below are browser-specific. |
| Git and MCP | Separate operation, authorization and response budgets. Native access excludes sensitive and generated paths. |
| Native runtime | Explicit local pairing and workspace approval. No cloud execution or unrestricted shell endpoint. |

The old source ZIP writer capped exports at 2,000 files / 32 MiB. The new
asynchronous source download is bounded separately from synchronous agent export.
See the export implementation for its exact limits and cancellation behavior.
An export failure leaves the original project unchanged. The source archive
must preserve every included file and binary byte. Sensitive exclusions must be
explicitly communicated.
