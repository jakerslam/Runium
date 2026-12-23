# Architecture Fortification release assessment

## Release position

Recommend a small, voluntary frontend-developer beta after feedback delivery is restored and verified. Browser-local web editing, preview and export are the initial wedge. Keep native execution private. Avoid expanding cloud execution, account infrastructure or new visual builders until external users identify needs.

## Architecture and reliability

[Provider boundaries](../architecture/development-providers.md) describes shared workspace revisions, operation IDs and ordered observations. Studio can use the shared operation and workspace interfaces independently of the native transport. The test-only remote simulator covers latency, disconnection, expired authorization, stale revisions, duplicate requests, unsupported operations, limits and out-of-order observations. A remote adapter could reuse the contracts. It would still need durable idempotency, authentication, scheduling, isolation, quotas, preview access control and billing decisions. Studio pairing UI, browser compilation and preview inspection remain specialized.

[Recovery](../native-runtime/recovery.md) covers revision-aware IndexedDB saves and native synchronization journals. Conflicting changes are rejected, independent project changes are preserved, and interrupted native writes require reviewed rollback. The private native replay passed install, preview, CRUD, synchronization, external edits, hot reload, tests, build, restart, persistence and cleanup. See [native evidence](fortification-evidence/native-results.json). Browser storage can be evicted and snapshot writes are separate transactions. Keep independent backups.

The [native security review](../native-runtime/verification.md) identifies same-user filesystem races, unrestricted user-account scripts and detached descendants as remaining risks. Pairing and bounded paths/output reduce exposure. They cannot provide OS isolation. Public native activation remains disabled.

## Product and accessibility

Library actions now fit and scroll within the viewport, support keyboard navigation and restore focus. Trash no longer inherits hidden Library filters. New projects suggest a working web starter and explain the selection. Studio overflow scrolls on short screens. Simple, Advanced, Vibe, Git and Python panels load on demand. Vibe retains scroll intent, limits synchronous conversation writes and announces generation status without repeatedly reading the full transcript.

The three views retain their existing mode accents and shared project state. Focused tests verify navigation, drafts, panel geometry, mobile controls and preview. This is targeted polish. A full independent visual and screen-reader review across every panel remains open.

Evidence includes [Library before](fortification-evidence/library-before.png), [Library after](fortification-evidence/library-after.png), [Simple](fortification-evidence/simple-workspace.png), [Advanced](fortification-evidence/advanced-workspace.png) and [Vibe](fortification-evidence/vibe-workspace.png). The [reference review](fortification-reference-review.md) is documentation-only research.

## Measurement

The [before](fortification-evidence/performance-before.json) and [after](fortification-evidence/performance-after.json) runs used local production previews on an Apple M3 Pro with 18 GiB RAM, Chromium and a 1440×900 viewport. Each is a single run. Cold editor readiness was 936 ms before and 921 ms after. Initial encoded resource bodies were 2,024,955 and 2,006,310 bytes. Vibe added 17,855 bytes on first switch after splitting. Thirty mode switches took 1,761 and 1,575 ms. These observations include automation overhead and do not establish a statistically reliable speedup. Browser heap readings are approximate. Reproduce with `scripts/measure-fortification.mjs` against a production preview.

## Dogfood and refinement

The [friction register](fortification-friction-register.md) tracks severity, reproduction and regression evidence. Cycle I examined persistence, native interruption, menu geometry and startup. Cycle II implemented recovery, focus, loading and streaming changes and replayed the affected tests. Cycle III used fresh Chromium contexts with three different web projects. Each created HTML, CSS and JavaScript, ran the preview, saved, reopened and exported. [Replay timings](fortification-evidence/dogfood-replays.json) show 1.65–2.15 seconds to first preview in automation. Human learning time is unmeasured.

| Session | Evidence and outcome |
| --- | --- |
| A, first use | Fresh project creation, editing, preview, save, reopen and export passed in three fixtures. |
| B, frontend | Browser preview, asset/compiler and project lifecycle regressions run in CI; the focused replay exercised HTML, CSS and JS. A full independent human application build was not performed. |
| C, Advanced | Panel geometry, search/workbench regression coverage and real MCP build/test/checkpoint verified. Keyboard and viewport coverage are automated. |
| D, AI-assisted | Mocked provider streams exercised proposal review, acceptance, stale changes and unavailable-provider states. No live API-key provider was used. |
| E, external agent | Real MCP pairing, scoped reads, approved writes, rejection, revocation, build and checkpoint passed. A signed-in Codex CLI completed a synthetic code task with MCP tools. Claude authentication returned 401 for an expired OAuth token, so its agent task remains unverified. |
| F, local AI | The installed qwen2.5:0.5b model passed actual private-bridge discovery, streaming, cancellation, disconnect and reconnect. [Local evidence](fortification-evidence/local-ai.json). UI context selection also has mocked browser coverage. |
| G, native full-stack | Private React/Express/SQLite reference replay passed the checks in native evidence. No public activation. |
| H, mobile | Browser tests exercised project creation, navigation, Vibe and feedback at phone widths. The responsive matrix covered 320–2560px. Physical device keyboard behavior remains unverified. |
| I, failure | Injected storage conflicts and interrupted native sync, provider simulation, feedback 503 and browser error-state tests cover recovery. |

The focused production-preview replay passed 39 tests across three repetitions. The unit suite passed 391 tests in 92 files. The production build and typecheck passed. The MCP protocol harness uses an isolated temporary workspace. Its optional Claude task requires renewed authentication.

## Delivery and owner decisions

Production feedback returned HTTP 503 on a non-submitting configuration probe. The expected GitHub inbox was verified private. The owner must configure `RUNIUM_FEEDBACK_GITHUB_TOKEN` server-side in Vercel production, redeploy and submit one marked synthetic report. Verify private issue creation and notification delivery. No credential was retrieved and no feedback record was submitted. See [distribution guidance](../operations/fortification-distribution.md).

No tracking, outreach, domain purchase or DNS changes were made. Use voluntary feedback and direct observation initially. Browser storage is origin-bound. Any future domain transition needs user-controlled export and import.

## Merge and deployment evidence

- [PR 72](https://github.com/jakerslam/Runium/pull/72) provider contracts, head `459f686b545b3d3a8024f98eaefcbc128b8746ee`, merged as `23e0513da64c1a7cb17b4064e7aeb8d291025e49`.
- [PR 73](https://github.com/jakerslam/Runium/pull/73) persistence and recovery, head `c0632b89907ce5ebc76f4fa80f58114ced6b0a12`, merged as `8836e2c4fdad1b4d106a11c665ffd64650cc1191`.
- [PR 74](https://github.com/jakerslam/Runium/pull/74) shared interactions and Library, head `d6e5b4a59568ff0cbb57581977e691e194f7c9a7`, merged as `cc66985531622a35c225d472c7b4af1b64db24b1`.
- [PR 75](https://github.com/jakerslam/Runium/pull/75) view stability, performance and distribution, head `5061471d5b8149d97aac795a993658532d97dd9a`.
- This assessment and its supporting scripts are in the following release-assessment PR. GitHub records the final merge commit and CI status for each PR.

The production deployment was verified at `8836e2c4fdad1b4d106a11c665ffd64650cc1191` during the campaign. Later deployment status must be checked against the corresponding merge SHA. Feedback delivery and Claude authentication remain owner actions.
