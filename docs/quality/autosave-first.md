# Autosave-first editing

## Persistence architecture

Studio holds project documents in React state. Source edits, file operations, accepted proposals and authorized agent edits update the shared project model. IndexedDB stores projects transactionally through `saveSandboxProjects`. The storage layer compares the previous local baseline with the stored project and serializes writes. Browser tabs exchange committed versions over BroadcastChannel. The workspace retains conflicting drafts for explicit review.

The Studio now debounces local writes by 250 ms and schedules a write within 1,500 ms during continuous edits. The local queue advances its baseline only after the storage operation completes. A newer edit during a write is queued again. The status refers to browser-local storage only. Git staging, commits, pushes, publishing, and connected-folder synchronization remain explicit operations with separate guarantees. Editor preferences and layout preferences use their existing browser storage paths.

Automatic formatting defaults on for new preferences and can be disabled in Project Settings. It runs on the focused document after an 1,800 ms editing pause. Results are discarded when the document changes or loses focus. Selection is mapped and formatting is a separate undo step. Formatter errors leave source intact. Ctrl/Cmd+S flushes local changes and requests formatting when enabled. Format on paste remains independently configurable. Existing formatting preferences are respected.

## Verification

The browser tests in `e2e/autosave-first.spec.ts` cover save-free editing and reload, formatting opt-out, idle formatting and undo, a simulated IndexedDB quota failure with retry, and two-tab conflict review. The formatter and Studio shell suites cover keyboard formatting and the toolbar. Tests use isolated browser contexts and synthetic source.

Before and after toolbar captures are in `docs/quality/evidence/autosave/`. The evidence script measures wall time from browser editor fill to the visible saved status, including automation overhead. The five samples are recorded in `timing.json`; they are not a device-independent latency guarantee. Run `RUNIUM_URL=http://127.0.0.1:5342 node scripts/autosave-evidence.mjs` against a local server to repeat.

## Limits and recovery

A browser may terminate before an asynchronous IndexedDB transaction completes. The application warns on navigation while changes are pending and attempts a flush when the document becomes hidden. Browser suspension, abrupt process termination and storage eviction can still lose recent edits. Export a backup for durable recovery. A failed write keeps the working document in memory and offers retry and export. A conflict requires choosing the stored or local version. Folder permission and external synchronization failures remain separate from local persistence. No cloud backup or automatic Git operation is implied.

The automated quota test injects a storage error and the conflict test coordinates two tabs. Real device power loss, browser eviction, remote GitHub availability and revoked operating-system folder permissions require separate environment testing.
