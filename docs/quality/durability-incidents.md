# Data integrity incidents

| Incident | Severity | Observation | Reproduction and cause | Fix and regression | Release and independent retest |
| --- | --- | --- | --- | --- | --- |
| Git history after immediate refresh | P0 | Dot reported losing two acknowledged local commits after refreshing immediately. Source survived. | Chromium reproduced an uninitialized repository after a successful commit. LightningFS deferred its directory map while file transactions had already completed. See [autopsy](git-durability-autopsy.md). | Revision-checked transactional Git storage, immediate reload and native export tests. | Integrated at 3e80c63. Chromium hosted smoke passed on Vercel and GitHub Pages. Independent retest remains outstanding. |
| Git operation fails after copy-on-write migration | P1 | Browser regression at 97a3c31 showed Source Control initialization failing with `flush is not a function`. No successful commit was acknowledged in this reproduction. | The caller still invoked LightningFS's flush on the new in-memory transaction view. | Commit `9a81b3b` removes obsolete flush calls; the outer durable wrapper awaits its IndexedDB transaction. Git durability and immediate-reload checks passed. | Local Chromium production preview also passed immediate reload, commit, branch and archive verification after updating the acknowledgement matcher. Independent hosted retest outstanding. |

Record the original observation separately from confirmed evidence. Include the build identity, browser, affected data, recovery limitations and retest result for each incident.

## Legacy project backup can reappear

During code review, a legacy local storage backup was found to remain after loading an existing IndexedDB catalog. If the catalog later became empty, loading could import the old projects again. The migration now reconciles divergent copies, awaits the project write, and removes only the unchanged backup after recording its import. Failed writes preserve the backup.

Independent review identified the deletion risk of retaining plaintext backups. Cleanup now uses a browser lock for cooperating clients and compares the backup immediately before removal. Older clients do not take that lock, so a write between comparison and removal remains a limitation. Unit tests cover failure and replacement; a real older-client migration replay remains outstanding.

## Git initialization failed before persistence

The MCP integration replay found that the durable Git adapter still called
the old filesystem's flush method. The new filesystem has no such method.
Initialization failed before the transaction could persist HEAD. The wrapper
now relies on withDurableStudioGit to commit the transaction before returning.
The browser integration replay stages and commits through approved MCP
operations, immediately reloads, exports the repository and verifies HEAD,
file contents and git fsck using native Git. This is a local reproduction.

## Preview storage can lag the authored application

Mobile expense dogfood reproduced a rapid edit followed by reload restoring
the previous preview value. The opaque preview sends storage snapshots to the
host asynchronously. The authored application's synchronous `setItem` return
does not establish the host's storage boundary. Project source persistence is
separate from preview application data.

The workspace now shows a preview-data acknowledgement only after the host
storage write succeeds, and reports write failures. Replay waits for the
second acknowledgement before reloading and checks the edited value. A
reload before acknowledgement can still lose an in-flight preview update.
The follow-up replaces synchronous preview writes with an asynchronous
acknowledgement contract. Legacy synchronous writes now throw before changing
state, preventing applications from reporting an unconfirmed save. Existing
stored values remain readable. Applications must migrate writes to
`runiumPreviewStorage` and await completion.

Independent code review by the PR 281 reviewer identified the asynchronous
boundary and a detached-preview path that never saved. The follow-up relays
detached writes to the workspace, reports write failures, and rolls back the
latest failed in-memory snapshot. The reviewer also identified inline script
termination through stored text, now escaped. Independent retesting of these
follow-up changes remains outstanding. Browser tests cover save, immediate
reload, quota rejection and legacy write rejection. The host acknowledges
after browser localStorage accepts the write. Browser data deletion, eviction
and device failure remain outside that guarantee.

### Snapshot validation follow-up

Review found that the host silently discarded non-string values and keys longer
than 8192 characters, then acknowledged the reduced snapshot. Assignment into
an ordinary object also lost the special key `__proto__`. The host now rejects
invalid snapshots before writing and preserves special keys as own properties.
Unit regression coverage checks that rejection leaves the prior snapshot
unchanged and that special keys survive a round trip. Independent review of this
follow-up is pending.

## HTML changed during project import

Severity P0. Import a ZIP containing an unrelated nested HTML file and export
it immediately. The first HTML file was parsed and serialized by the browser.
This changed whitespace and document structure and removed external resource
tags from the saved source. The importer now reads metadata without rewriting
the file. The UI regression in `e2e/preview-import-integrity.spec.ts` compares
the original and exported HTML before and after editing another file. Text
imports preserve UTF-8 BOMs and reject invalid UTF-8 instead of replacing bytes.
Independent code review found no sandbox relaxation in the HTML metadata change.
The browser regression covers UTF-8 fixtures including a BOM. Production
verification remains pending.

### Independent retest and concurrent preview follow-up

Independent review identified that JavaScript object literals dropped special
keys during rehydration, failed reads could be replaced, and multiple previews
could overwrite one another. Stored JSON is now parsed as data, failed reads
reject writes, and cooperating hosts use a Web Lock and compare the last
acknowledged snapshot before writing. A stale preview must reload before
saving. Browsers without Web Locks in a secure context reject writes.
Acknowledgments include document and runtime identifiers so a reloaded
preview cannot accept an earlier document's response. Browser regressions
cover save/reload, special keys, quota rejection and two-tab conflicts.
The independent reviewer checked the implementation and reported the
self-reload case, which the runtime identifier addresses. Further independent
browser/security acceptance remains open.
