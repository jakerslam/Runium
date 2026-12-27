# Product readiness and cohesion

## Baseline and integration

Audit started on 2026-12-27 from origin/main `c14394b`. The owner checkout
at `/Users/jay/Document (Lcl)/Coding/Runium` was on
`feat/vibe-toolbar-header-architecture`, HEAD `c63a39e`, with uncommitted
changes across the workspace, dialog and styles. PID 93158 listened on 5174
with that working directory. Settings → Application on the actual instance
reported `8762f16`, development, built 05:47 UTC, with local changes.
The identity was generated at server startup, so it differs from the current
checkout HEAD. No owner storage or local changes were cleared. The audit used a
separate checkout on port 5399 and isolated browser profiles.

Main advanced to `8a4c6c3` during the audit. PR #216 corrected the file-size
ratchet failure seen in the preceding release workflow. Its merged code passes
the ratchet without raising the ceiling. PR #215 remains an experimental
Code Mode campaign and was left untouched. The owner's checkout contains
ongoing changes and was not reset or overwritten.

## Friction register

| Priority | Reproduction and impact | Resolution and verification |
| --- | --- | --- |
| P1 | Open owner port 5174, then inspect About. Startup identity and checkout differ, and the checkout trails main. This can make integrated fixes appear absent. | Preserve the active local edits. Use the separate integrated checkout for this audit; reconcile the owner checkout and restart after its edits are reviewed. About exposes commit, environment and build time. |
| P1 | Release run for `c14394b` fails the file-size gate before browser validation. | PR #216 extracted Explorer positioning and restored the ratchet. `node scripts/check-file-size.mjs` passes on `8a4c6c3`. |
| P2 | Open Feedback for a bug. There was no structured place for reproduction, expected/actual behavior or a screenshot. | Added optional fields and explicit PNG/JPEG attachment, capped at 1 MB. Version/view are included, diagnostic details remain opt-in. Browser and server tests cover failure, consent, private-inbox checks and upload. |
| P2 | Open the last file in the 10,000-file synthetic workload. The first measured run exceeded the 150 ms warm target. | Record the workload and frame/heap measurements; investigate isolated repeat runs before changing storage. The target is aspirational and this run includes automation and competing build/test load. |
| P3 | Compare feedback before and after in the same theme, viewport and default workspace. The expanded detail fields add vertical content. | Keep reproduction details collapsed by default and constrain the dialog to the viewport with scrolling. Paired screenshots are in the evidence directory. |

No data-loss or security defect was observed in the exercised tests. This is
bounded evidence, not a guarantee for every workload.

## Product-wide dogfood and visual review

A fresh Chromium profile created a web project, reopened it from Library,
visited Import and Settings, and switched among all three views. Both themes
were inspected at 1440 × 900. Screenshots are in
[product-readiness evidence](evidence/product-readiness/). They show Home,
Library, creation, import, settings, project menu, the three views, connection
root, external agents and MCP. Conversation, change review and provider error
screenshots use deterministic provider fixtures. The self-development screenshot
shows the restored guide. No owner source or credentials are in the images.

The rendered review found the three views share navigation and neutral
surfaces, with green, blue and purple accents. Pro Dev's explorer and editor
remain distinct from Vibe's conversation surface. The connection root offers
intent-first navigation. Feedback now keeps advanced details collapsed.
Owner visual acceptance is still needed for sustained use, especially Vibe
conversations with real model responses. Automated accessibility is not a
substitute for assistive-technology review.

## View assessments

- **Home and Library:** Creation, reopening, filtering, archive/restore,
  duplication, backup and import entry points passed browser tests. Fresh
  onboarding and narrow layouts were exercised. Private repository import
  requires an authorized account.
- **Simple Dev:** Browser editing, preview, resize, console and restoration
  checks passed within the supported browser runtime. Arbitrary Node services
  and large asset-heavy projects remain outside this scope.
- **Pro Dev:** Quick Open, keyboard navigation, search, reviewed replacement,
  terminal, workbench resizing and theme checks passed. Native execution stays
  gated. GitHub write and pull checks require a disposable authorized branch.
- **Vibe Code:** Drafts, connections, conversation rendering, proposal review,
  cancellation and recovery are covered by deterministic responses. Existing
  conversation presentation and cross-view restoration have regression
  coverage. Live provider streaming and model quality remain unverified.
- **Connections:** Hosted selection and validation, local pairing failures,
  external-agent permission review, MCP configuration import and revocation
  are exercised with fixtures or local protocol tests. A generated client
  configuration is not a verified external client connection.
- **Settings and continuity:** Theme, layout, selection, source and preview
  persistence are covered by browser tests. View visibility and defaults use
  shared preferences. Existing project data remains in browser storage.

## Integrity and security

Autosave failure/retry, concurrent-tab conflict choice, historical restore,
lazy file hydration and unchanged source export are covered by the selected
browser suite and unit tests. Browser site-data deletion can still remove
local projects, so export backups. Agent changes retain approval and revision
checks. No public MCP or unrestricted native execution was enabled. Feedback
screenshots are explicit attachments to the private inbox and require a token
with contents write permission in that repository as well as issues write.
The server checks repository privacy before writing. No live feedback was sent.

## Performance

[Recorded Chromium measurements](../../benchmarks/product-readiness/interaction.json)
include automation overhead, concurrent testing/build load and synthetic
root-level files. One cold context per size was measured. They are not
statistical warm-latency or production benchmarks.

| Files / source | Explorer | Open | Edit/save | Max frame gap | Peak JS heap |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 / 2 MiB | 1368 ms | 109 ms | 171 ms | 183 ms | 107 MB |
| 500 / 10 MiB | 1217 ms | 343 ms | 126 ms | 167 ms | 104 MB |
| 2000 / 50 MiB | 1247 ms | 350 ms | 144 ms | 167 ms | 109 MB |
| 5000 / 100 MiB | 1303 ms | 482 ms | 241 ms | 183 ms | 123 MB |
| 10000 / 250 MiB | 1984 ms | 1308 ms | 540 ms | 300 ms | 157 MB |

Cancellation completed in 97–122 ms. An [idle repeat](../../benchmarks/product-readiness/interaction-idle.json)
measured 747 ms to open the 10,000th file, including 148 ms for Quick Open
and selection and about 530 ms until the editor was visible. These single
synthetic runs miss the aspirational 150 ms warm-open target.
The benchmark covers Explorer, open, save and cancellation. Browser tests also
exercise preview and view switching. Long-duration human usage, real-device
memory behavior and isolated warm/cold profiling remain outstanding.

## Self-development

A full tracked-source ZIP of the integrated repository was imported into an
isolated Runium workspace. Compatibility and conflict prompts were reviewed.
Quick Open located `docs/getting-started/private-beta.md`; the guide was edited
in Runium to explain the new feedback attachments, copied out through the
editor, and reloaded successfully. The screenshot is
[self-development](evidence/product-readiness/self-development.png).

| Step | Authority |
| --- | --- |
| Import, navigate, edit, inspect and reload | Runium UI, driven by Chromium automation |
| Diagnostics, verification and preview | Browser checks and external Node test/build tooling; preview exercised in the browser suite |
| Agent assistance | Deterministic provider proposal test; no live model used |
| Commit and push | External Git and GitHub tooling for this campaign |
| GitHub clone/push through Runium | Credential-gated tests; no disposable authorized token supplied |

This is an automated bounded exercise, not a claim of a sustained human
session or fully self-hosted build.

## Onboarding and independent review

A clean browser created and reopened a project and used each view. The
[reviewer guide](../getting-started/private-beta.md) covers setup, optional
connections, limitations and feedback. No independent reviewer participated.
Collect independent feedback and manual accessibility/visual acceptance before
expansion.

## Release verification

The prior release failed the ratchet; PR #216 fixed it. PR #217 merged the
feedback and audit changes as `09b0242`. The subsequent integrated main
included PR #215 and passed the [version workflow](https://github.com/jakerslam/Runium/actions/runs/52075093765)
with test, browser, package, semantic release and publication all successful.
The [0.15.0 release](https://github.com/jakerslam/Runium/releases/tag/v0.15.0)
is tagged at `2bba642123505b680c7e7ecd3da568ac12fa2f3c` and contains the web
archive and version metadata.

The [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/52078164412)
succeeded for that release commit. Its About screen reported
`0.15.0-build.186`, production, commit `2bba642`. The public Vercel alias
reported `0.14.0`, production, commit `a3e2519` with a local-changes marker.
That commit has the same application source as the stable release; the
release commit changes only package version and changelog. Vercel reported a
build rate limit for `2bba642`, so the stable version is not verified on
that alias. Both public sites passed isolated project creation and switching
among all three views; the feedback dialog opened. No live feedback or
provider request was sent.

The owner port 5174 was preserved. Its checkout continued to receive local
changes during the audit. Reconcile those changes before updating that
checkout and restarting its development server. About reflects the identity
generated at startup, so check the checkout HEAD and local changes as well.

## Verification and remaining work

On the candidate, TypeScript, 555 unit tests (one skipped), health checks,
file-size ratchet, companion setup tests and the production build passed. The
focused browser run passed 29 tests; the extended run passed 18 and skipped 3
credential-gated tests, including local persistence, preview, terminal and
navigation checks. Built-preview smoke passed 23 tests. The local MCP protocol replay passed
with a 206-file project, including approval, write, revocation, build and
checkpoint. Automated WCAG checks found no violations in the expanded feedback
dialog at 390 px in either theme. Feedback has dedicated
browser and server tests. The integrated release and Pages deployment succeeded as recorded above.
The Vercel stable-version deployment and owner checkout remain outstanding. See [the expansion gate](view-expansion-readiness.md) for the
decision and [view integration](../architecture/view-integration.md) for the
existing contracts. Do not add a new development view during this campaign.
