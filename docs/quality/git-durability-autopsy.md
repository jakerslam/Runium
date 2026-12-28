# Git durability autopsy

## Integration correction

The merged Git wrapper still called LightningFS's flush method on the new private filesystem view. The workspace smoke test reproduced a failure during initialization. The obsolete calls were removed. The outer durable transaction remains the success boundary. The immediate reload test also accepts the current saved locally acknowledgement.

## Incident and reproduction

Dot reported that immediately refreshing after an acknowledged local commit could lose two commits while source survived. Waiting roughly four seconds appeared to help. Hosted inference and authenticated GitHub operations were outside that review.

The pre-fix Chromium reproduction is preserved in commit `12d0479` and [baseline trace](evidence/git-durability/baseline.json). The source build was `7b56316`, version 0.17.2-dev. The disposable browser profile used IndexedDB and localStorage on localhost. After two real commits, the test refreshed immediately after the success notice and Source Control offered initialization again. The trace records browser identity, database identity and transaction times. It does not establish Dot's exact browser storage state. The original test and trace can be checked out in a separate worktree without touching user projects.

## Confirmed mechanism

LightningFS 4.6.2 writes file bytes through IndexedDB while directory metadata is maintained in memory. Its README documents a 500 ms debounced superblock save. The installed implementation writes file data through idb-keyval and schedules the superblock separately. The Git wrapper returned the commit object ID as soon as isomorphic-git completed, and the panel immediately displayed success. A reload before the superblock save can leave the persisted directory map without the new Git paths or refs. The reproduced result was an absent repository, not proof that every object byte was deleted. The trace and source support this mechanism. They do not establish that all historical reports have the same failure.

## Correction and guarantees

The isomorphic-git API remains in use. A private copy-on-write filesystem view loads the latest repository revision. Changed files, directories, deletions and the project-ID association are written in one IndexedDB transaction. A revision comparison in that transaction prevents stale writes. Web Locks serialize operations per project where available. The transaction completion event is the success boundary. A failed transaction leaves the previous committed revision intact. Strict transaction durability is requested where supported. Browser implementations and storage policies still control durability. This does not guarantee survival of power loss, eviction or clearing site data.

Existing LightningFS repositories are copied on first access without deleting the original. The new store becomes authoritative only after the copy transaction completes. Project source and metadata use the existing project save queue before Git actions. Checkout and clone also await that queue before reporting completion. The two stores are separate transactions, so a failure between them can leave Git ahead of the editor. Export and a project backup remain available for recovery.

All Git mutations pass through the same boundary, including initialization, staging, hunk operations, commits, branch changes, import, clone, fetch, pull, merge, conflict resolution and remote configuration. Network operations can have external effects before local storage succeeds. Inspect remote state before retrying a push after an error. No authenticated remote mutations were used in this campaign.

## Recovery

Use Source Control's inspection action to list unreferenced loose commits, then export the Git archive to preserve objects. Inspection is bounded and does not scan packed unreachable objects. Native Git can inspect an exported repository with `git fsck --full --no-reflogs`. No branch is rewritten automatically. A lost legacy directory map can make inode data impossible to identify through the filesystem; retain the original browser profile and storage. Do not clear site data. Recovering such a profile may require specialist investigation.

## Verification

The [production results](evidence/git-durability/production-results.json) record 30 immediate reload trials plus tab closure, quota failure and branch checkout. Each trial exports to native Git and checks history, HEAD, branch, source, index/worktree status and fsck. [Stress results](evidence/git-durability/stress-results.json) cover stale tabs and 10- and 40-commit sequences. Additional Chromium tests exercise process restart, object/ref/index failures, delayed transactions and a functional three-file budgeting app. Firefox and WebKit each passed a reload/export, tab-reopen and quota-failure fixture. These are limited browser samples.

The [timing summary](evidence/git-durability/timing-summary.json) covers 60 commits from 30 small-project trials. [Benchmark summaries](evidence/git-durability/benchmark-summary.jsonl) cover five commits each at 3, 50 and 200 files. Times start at operation preparation and end at storage completion. The persistence segment starts after Git computation and ends after transaction completion. UI paint time and network time were not measured. These small samples are not performance guarantees.

## Release and independent acceptance

The local production build at `ed55c0077d7d12bb8e3d3eb9682b2cf67ca41005` reported 0.18.0-dev with a clean source tree. Chromium passed 44 tests, with three opt-in benchmarks skipped. This includes 30 immediate reload trials, incomplete legacy storage preservation and migration of a native Git fixture. The three benchmarks passed separately on the earlier implementation. Firefox and WebKit each passed three focused fixtures on 0.17.2-dev. The integrated unit suite passed 572 tests with one skipped, and typecheck, file-size and health checks passed. The fix was integrated into main at `3e80c633d6170ec20822a78cf117d353269ae27b`. [Hosted verification](evidence/git-durability/hosted-verification.json) passed in Chromium 161 on Vercel and GitHub Pages. Both reported that commit. Vercel additionally reported local changes, so its build provenance is less precise. Each hosted smoke created two commits, refreshed immediately, checked history, exported the repository and passed native Git validation. Run `node scripts/verify-hosted-git-durability.cjs` to repeat against disposable browser profiles. Independent retest by Dot remains outstanding. To retest, create a web project, initialize Git, stage and commit, edit and commit again, then refresh immediately on the success notice. Reopen the same project, inspect history and export the Git archive. Unzip into a disposable directory, run `git log`, `git rev-parse HEAD`, `git branch` and `git fsck --full`. Use `git checkout-index --all` before checking worktree status. Record the build, browser and result. No waiting is required.
