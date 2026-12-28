# Integrated release fortification

## Baseline

The initial integrated revision was `cf55181c33e92eb578d7edb6b9010fd14db02187`.
[Release run 52218649921](https://github.com/jakerslam/Runium/actions/runs/52218649921)
passed unit tests and failed browser acceptance with 333 passed, 11 failed and
26 skipped. Packaging and publication therefore did not run. The latest stable
release at the audit was v0.18.0. PR 260 contained the hosted collaboration
verification record and is included in this work.

The baseline was reproduced in a clean worktree with Chromium and traces.
The independent reviewer reproduced the 11 failures and inspected rendered
controls and pointer hit testing. Individual campaign reports describe their
own evidence. The integration exposed shared UI changes affecting older tests
and a real resize hit target regression.

## Regression closure matrix

| Original test | Classification and cause | Correction and preserved invariant | Verification |
| --- | --- | --- | --- |
| Editor context and resizing | Product regression. The one pixel divider was covered by the preview toolbar. The pointer hit the toolbar and the split did not move. | Give the divider a nine pixel hit area and keep the visible line one pixel wide. Preserve editing and actual pointer resize. | Focused drag changes geometry and value; independent hit test and drag passed. |
| Explorer keyboard and count | Obsolete assertion. The footer and Expand all button moved or disappeared. | Show the folder count in the heading, use Explorer actions to expand, verify keyboard navigation, nested files and reload. | Focused Explorer test passed. |
| Folder rename collision | Obsolete footer assertion after successful collision and rename steps. | Verify the named folders and files after collision, valid rename and drag. | Focused Explorer test passed. |
| Pro Dev light activity colors | Obsolete selected color expectation. The selected surface uses a neutral color mix. | Compare with the current design token expression; retain hover, focus and selection checks. | Light and dark focused checks passed. |
| Runium in Runium | Obsolete Expand all button after successful real source import. | Use Explorer actions, edit real source, save, reload and verify the exported ZIP contains the edit. Retain preview diagnostics. | Focused browser replay and independent replay passed. |
| Vibe conversation continuity | Obsolete welcome heading. | Use the current welcome and retain draft, conversation, sidebar and view checks. | Focused Vibe suite passed. |
| Vibe chat and rejected credentials | Obsolete welcome heading. | Check current heading, disabled send, connection, rejection, draft recovery and response. | Focused Vibe suite passed. |
| External pairing and narrow onboarding | Obsolete welcome heading. | Verify current welcome at five widths and distinguish paired agent from chat connection. | Focused Vibe suite passed. |
| Provider switching and reload | Obsolete welcome heading. | Verify selected provider, cleared credentials and retained draft after reload. | Focused Vibe suite passed. |
| Disconnected welcome action | Obsolete heading and accessible button name. | Use AI Connections and verify disabled send and settings dialog. | Focused Vibe suite passed. |
| Project Options dismissal | Obsolete initial menu focus expectation. Select paths now comes first. | Check keyboard traversal to the hidden files checkbox, Escape focus restoration and subsequent Explorer action. | Focused workspace test passed. |

## Integrated boundaries

Git uses the transactional filesystem. The Git suite covers initialization,
staging, commits, branch refs, immediate reload, native Git export, concurrent
writers, failed persistence and legacy migration. No LightningFS flush call
was restored. The self development replay imports the real tracked source
through the visible ZIP workflow and verifies the saved source in the export.

The collaboration browser test uses two MCP SDK clients through the companion.
It covers distinct identities, assignments, acknowledgement, source edits,
private conversation filtering, reconnect and revocation. The real Codex test
requires local Codex and Ollama. Dot and Dash are agent names without supplied
live harness endpoints. Their independent sessions remain unverified.

Visual Dev remains a development only harness. Its existing foundation tests
cover mapping, edits, history and stale references. Home and mobile lifecycle
coverage remains in the full browser suite. Pro Dev retains its device policy.

## Release process

The existing Version and release workflow stops packaging when browser
acceptance fails. The Pages workflow deploys independently, which explains
why a successful Pages run did not establish a stable release. Focused PR
checks covered the changed areas while the complete browser suite ran on push.
The corrected tests retain the original user workflows. Release publication
continues to depend on full browser acceptance.

Vercel's production alias at the audit pointed to
`97a3c3149290f194dad1d95e0331eaf6bdd96dfb`, READY, with creation time
2026-12-28 01:39 UTC. The previous production deployment request returned
HTTP 402, `api-deployments-free-per-day`, with a 24 hour retry interval.
The existing production deployment passed the hosted Pro Dev smoke in light
and dark modes (quick open, search, preview and edit/reload). Its About dialog
reports local changes, so it is not proof of a clean release identity. Pages
passed the same smoke at `cf55181` and the Vibe proposal/restore smoke with a
deterministic provider. No billing or infrastructure settings were changed.

## Coordination

Core Architecture Consolidation owns shared view contracts, command
conventions and expansion gates. The observed resize hit target and menu
focus issues are relevant inputs for its interaction contracts. This change
keeps the corrections in the existing workspace components.

## Verification results

Local unit validation passed 590 tests (one skipped), TypeScript, health
checks and six companion setup checks. The production build passed. Chromium
full-suite results: 344 passed, 26 skipped, zero failures on the second
local run. Release status is recorded by the linked release workflow. A preview readiness timeout during the loaded local run passed on
isolated replay. Firefox initially had two timing failures and a Chromium-only
resource measurement failure; all three passed on isolated replay after the
measurement was made portable. WebKit passed 20 tests with three opt-in
benchmarks skipped, and its portable measurement replay passed.

The successful five-context Chromium smoke measured median editor readiness
1,031 ms, first preview 1,043 ms, edit to preview 192 ms and save 35 ms; p95
was 1,115, 1,175, 206 and 44 ms respectively. Earlier Pro Dev workspace readiness was
1,337 ms in one 253-file sample, and the autosave evidence measured 332–635 ms
from editor fill to saved. These use different operations and workloads and
are not directly comparable. Browser runs overlapped with the build, so the
numbers are observations, not performance guarantees. The collaboration test
records panel and MCP timings as attachments. Large project limits remain as
reported in the existing Pro Dev readiness record.

The 26 default skips match the baseline. They cover local Codex and Ollama,
local inference and repository corpora, three opt-in Git benchmarks, live
GitHub transport and scoped push credentials, DeepWiki network access, five
experimental completion cases, full repository and external project dogfood,
and explicitly requested visual evidence captures and comparison phases.
These are not substitutes for the default acceptance checks.

Hosted smoke identities and results are in the evidence directory. The Pages
Pro Dev smoke covered quick open, search, preview and edit/reload in both
themes; its Vibe smoke used a deterministic provider. Vercel passed the Pro Dev
smoke at the dirty identity described above. Publication and deployment are
separate stages; see the [release workflow](https://github.com/jakerslam/Runium/actions/workflows/version.yml)
for the integrated release gate.

## Branch policy

The repository runs fast validation, critical workspace smoke and production
Git checks on PRs. Complete browser acceptance gates release packaging.
Changes to shared workspace controls should include the existing affected
workflow tests. Review branch protection and required check settings with
the owner before changing repository policy. No protection settings were
changed in this campaign.
