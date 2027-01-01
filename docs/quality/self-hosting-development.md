# Self-hosting development evidence

## Baseline and scope

The browser replay used Runium revision `a3fb593dcf484f882cbe6c5c12276c236b20af8a` (#304), with a disposable browser profile and isolated local MCP companion. The GitHub import selected package.json and the Vibe stream client and its test. It did not clone Git history or import the entire dependency tree. No paid inference or external provider was enabled. The replay is reproducible with `scripts/dogfood-runium-self-host.mjs` against a running local development server. Set `RUNIUM_SELF_HOST_URL` to its origin. The optional GitHub authentication uses the configured gh session.

## Actual development replay

Through the browser's permission interface and the authorized MCP interface, the replay read the real source and test, proposed and applied a change rejecting invalid streamed event shapes, and exported the modified files. The exported files were transferred into an isolated Git worktree. The scoped browser build and test failed because the imported client references runiumAccount, which was outside the selected paths. Git status and staging failed because the import has no HEAD. Commit, push and PR creation were therefore completed outside that browser workspace. No claim of fully native completion is made.

The raw measured call timings and errors are in [scoped replay](evidence/self-hosting/scoped-replay.json). The browser replay took 13.4 seconds. The full local worktree passed type checking, the production build, and all 166 unit test files (739 tests, 2 skipped). A separate Chromium run passed 28 tests covering Simple Dev, Pro Dev, Vibe Code and Visual Dev, including persistence, source handoff and light/dark accessibility. These are local results, not live inference or production workflow verification.

## Development scorecard

| Metric | Observed result |
| --- | --- |
| Actual development tasks attempted | 1 scoped source fix |
| Completed entirely in Runium | 0 |
| Native completion rate | 0/1, 0% |
| Partial tasks | 1, source editing and export succeeded |
| External transitions | 1 handoff from browser to local tools for validation and Git |
| Blocking friction | 2 observed: incomplete dependency scope and absent Git history |
| Resolved and replayed in Runium | 0; the scoped limitations remain |
| Significant regressions introduced | None found in the local suites |
| Verified production improvements | None verified for this change |
| Inference capacity and efficiency | No live inference measured |

## Friction register

| Task | Severity | Root cause and workaround | Status |
| --- | --- | --- | --- |
| Build scoped import | Blocking | Relative dependency outside imported paths. Validate in full local worktree. | Open for scoped imports |
| Stage imported changes | Blocking | Source import has no Git HEAD. Apply exported files to the existing Git worktree. | Open for source imports |
| Inspect large repository | Significant | Full browser import has substantial memory and startup cost. See #312 measurements and native preflight limits. | Investigation in #312 |
| Stream malformed provider event | Significant | Parsed null and array events were accepted as objects. Validate shape and add a regression test. | Fixed in this change; live provider unverified |
| Multiple selection spacing | Significant | Canvas lacked visible pixel gap measurements. #313 adds CSS-pixel guides. | Local focused tests passed in #313; release pending |

## Integration register

| Work | Evidence and status |
| --- | --- |
| #304 | Merged as a3fb593. Release run [53210454765](https://github.com/jakerslam/Runium/actions/runs/53210454765) was in progress at inspection. Production returned HTTP 200; deployed revision and live workflow not established. |
| #306 | Updated with main's corrected GET/POST browser mocks, 29 targeted browser tests passed. Hosted checks restarted. |
| #309 | Stacked on updated #306, 5 targeted browser tests passed. Hosted checks restarted. |
| #310 / #311 | Assistant integration and attachment handling. #311 is stacked on #310 and passed focused local checks. Live provider verification remains outstanding. |
| #312 | Draft runtime compatibility assessment. Full repository browser import measured about 3.3 seconds and 364 MB heap, warm host build 38.84 seconds. Native preflight blocked the large pnpm workspace. |
| #313 | Pixel distance guides for multi-selection. Focused geometry, type and Chromium checks passed. PR title corrected for conventional-commit validation. |

### Release failure autopsy

The earlier release browser failure came from a test mock assuming all /api/vibe requests carried a POST body. Capability discovery also sends GET. #304 corrected the mock. The same correction was integrated into #306 and then #309. The exact integrated release run and deployment still need confirmation.

## Gates

| Gate | Status | Evidence and remaining limitation |
| --- | --- | --- |
| G1 integration | Partial | Updated #306/#309 targeted checks pass; hosted integration pending. |
| G2 release | Partial | Main release running at inspection; production HTTP 200 alone does not identify revision. |
| G3 self-hosting | Partial | Real source edited via MCP; scoped build and Git blocked. |
| G4 runtime | Partial | #312 real repository import and host build measured; native workspace unsupported in preflight. |
| G5 agent development | Partial | Authorized MCP edits and export exercised by a browser-driven client; independent agent lifecycle not verified. |
| G6 visual efficiency | Unverified | #313 covers distance guides; no timed professional comparison. |
| G7 redesign | Unverified | No multi-page professional redesign benchmark completed. |
| G8 floating assistant | Partial | #310/#311 focused tests; live provider and full release verification pending. |
| G9 external free inference | Blocked | No authorized shared free route verified. Provider terms and credentials remain owner-dependent. |
| G10 personal free onboarding | Partial | #309 gate-state browser tests pass; live personal provider unverified. |
| G11 cross-view integrity | Partial | Local cross-view browser tests pass; full integrated revision and production replay pending. |
| G12 independent user readiness | Unverified | Automated tests do not replace independent user sessions. |

## Visual and design scope

The distance guides in #313 compare the latest selection with up to eight nearby selections, reporting horizontal and vertical border-box gaps in CSS pixels independent of zoom. Overlapping axes have no gap guide. This is one professional workflow improvement. Comprehensive Figma parity, professional multi-page redesign and independent efficiency measurements remain unverified.

## Security and owner actions

The replay uses a temporary companion home and explicit workspace authorization. It does not record provider secrets or enable paid inference. Review and merge dependent PRs in order after current checks pass, verify the deployed revision and replay the production workflow. Authorize a suitable personal provider for live onboarding verification. Resolve shared free inference authorization before enabling any shared route. Arrange independent visual and accessibility review and repeat the self-host task in a complete Git-backed workspace.

The existing user workspace and its local changes were preserved.
