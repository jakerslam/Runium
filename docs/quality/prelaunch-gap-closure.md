# Pre-launch gap closure register

## Release decision

**Hold public launch.** Baseline `cdeb1d0886b8c0b8556887475387f30d39afb9a1` (0.28.1) had a successful Vercel commit status. A fresh browser loaded the production home and entered local mode. This does not verify the full deployed application or the changes below. No paid services, shared inference or public acquisition were activated.

## Prioritized ledger

| ID | Campaign / surface | Severity | Reproduction and actual result | Expected / cause and action | Owner / evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| V-01 | A / library cards | P2 | Create projects and open grid Library. Actions straddle the artwork boundary. | Keep actions with metadata. Fixed position and reserved space. | Workspace UI, [visual evidence and independent review](prelaunch-closure-visual.md) | Merged and production verified at 320, 390 and 1440 px |
| S-01 | B / preview storage | P0 candidate | Save a snapshot with special keys, or encounter a failed recovery read. Previous normalization or rehydration could drop keys. | Reject invalid snapshots and failed reads before acknowledgement. Parse serialized JSON on rehydration. | Runtime, [compatibility evidence](project-compatibility-tournament.md) | Merged; independent code review and production save/reload and two-tab conflict checks passed |
| C-01 | C / OmniRoute | P1 | Configure an invalid gateway URL and inspect provider availability. | Do not advertise unusable routes. Validate configuration before exposing availability. | Infrastructure, [activation gates](prelaunch-infra-readiness.md) | Merged; live inference and quota isolation unverified |
| D-01 | D / cloud backup | P1 | Attempt provider activation without a configured storage service. | Keep optional backup gated until ownership, integrity and restore are verified. | Infrastructure, [activation gates](prelaunch-infra-readiness.md) | Infrastructure blocked |
| X-01 | E/F/G / continuity | P1 | Switch four views after editing and reload, then inspect source and Git. | Preserve project identity and acknowledged changes. Added browser regression and documented coverage. | Workspace, [cross-view and mobile evidence](prelaunch-cross-view-git-mobile.md) | Merged; local regression passed, live Git and physical devices unverified |

Severity describes the potential impact, not proof of a production incident. Each workstream report records the remaining scope and evidence. P0 candidates require independent retesting before closure.

## Campaign gates

| Workstream | Current evidence | Remaining gate |
| --- | --- | --- |
| A | Populated library before/after and independent review. | Full surface review, dark and list states, physical touch, competitive scores. |
| B | Licensed compatibility corpus and runtime regression in progress. | Full application functionality and remote Git across corpus. |
| C | Gateway configuration guard and upstream verification. | Authorized live inference, concurrency, independent security review. |
| D | Provider availability checked. | Private backup/restore and account isolation on configured storage. |
| E/F | Local four-view and Git durability browser regressions. | Authorized remote push/pull and conflict recovery. |
| G | Mobile browser emulation. | Physical iOS and Android typing, keyboard and touch review. |
| H | Baseline status and production home smoke. | Exact deployed revision and full production acceptance after integration. |

## Release recommendation

Keep local development available. Keep optional cloud and shared AI disabled until their respective gates pass. Obtain independent security and persistence review, physical-device evidence and owner approval before public launch. Passing local tests alone does not satisfy these gates.

## Verification and release identity

- Local production build and TypeScript checks passed. The unit suite passed 682 tests with one skipped before the final browser regressions. CI must validate the integrated revision again.
- [PR 286](https://github.com/jakerslam/Runium/pull/286) covers library actions, [PR 287](https://github.com/jakerslam/Runium/pull/287) covers preview storage and the compatibility corpus, [PR 288](https://github.com/jakerslam/Runium/pull/288) covers cross-view checks, and [PR 289](https://github.com/jakerslam/Runium/pull/289) covers gateway availability.
- Independent review of preview storage found special-key rehydration, failed-read replacement, stale previews and acknowledgment routing risks. The follow-ups preserve JSON keys, reject failed reads, serialize cooperating writes with Web Locks, compare the prior snapshot and bind acknowledgments to the document instance. Browser support requires a secure context with Web Locks. Corrupt data is preserved and requires external recovery.
- The upstream OmniRoute dependency install, native checks and four gateway tests passed. Its full build was interrupted after approximately 11 minutes under disk pressure. No live inference was run.

## Production verification

On 2026-12-31, Vercel reported [runium.vercel.app](https://runium.vercel.app/)
as READY in production at `59e84e3bc221562314c7625945c472e3cd1e14b3`.
The deployment includes merged PRs 286–290. Five Playwright checks against
the production alias passed using isolated browser contexts. They covered
library actions at 320, 390 and 1440 px, preview save/reload and quota
rejection, and stale two-tab write rejection. These checks use local
projects and do not verify authenticated cloud, remote Git or live inference.

All five pull requests passed their browser and other reported checks before
squash merge. The main-branch release workflow is tracked at
[run 52929795758](https://github.com/jakerslam/Runium/actions/runs/52929795758).
The upstream full build remains unverified and public launch remains on hold.
