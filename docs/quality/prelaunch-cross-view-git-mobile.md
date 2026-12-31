# Pre-launch cross-view, Git and mobile verification

Baseline: v0.28.1, cdeb1d0886b8c0b8556887475387f30d39afb9a1. Local Chromium and Playwright mobile emulation were used. These results do not establish production or physical-device acceptance.

## Cross-view

The new `e2e/prelaunch-cross-view.spec.ts` creates a disposable web project through the workspace UI, authors HTML in Simple Dev, edits it in Pro Dev, reviews and accepts a Vibe proposal, edits the heading in Visual Dev, returns to source, and reloads. Both source edits and the accepted notes file are checked after navigation. Vibe inference is a deterministic test response, so this verifies review and persistence rather than live provider access.

`e2e/shared-workspace-continuity.spec.ts` also checks selection and scroll restoration, runs 36 view switches with one preview frame, and records Chromium session resource measurements. Results are attached to the Playwright report. Measurements are diagnostic and do not establish a hardware performance target.

## Git

The continuity suite creates a local repository, stages and commits twice, immediately reloads on the displayed acknowledgment, creates a branch and immediately reloads again. It checks history and exports an archive to verify both commit objects and branch refs. This covers local commit and branch durability. It does not verify a remote push, private repository access, or conflict recovery. See [the Git durability autopsy](git-durability-autopsy.md) for prior incidents.

## Mobile

`e2e/mobile-polish.spec.ts` passed 8 checks across iPhone Safari and Android Chrome emulation. Coverage includes editing, preview, mode switching, reload, export, narrow and landscape menus, simulated keyboard viewport behavior and Vibe proposal review. Native keyboards, touch selection, OS file pickers and real-device performance still require physical-device checks. Existing [mobile findings](mobile-end-to-end-dogfood.md) remain relevant.

## Verification and limitations

The three continuity checks and the four-view scenario passed in Chromium. The separate Visual Dev and Vibe handoff suite passed 19 checks against the same local build, including automated accessibility checks in both themes and source-native editing. No independent human review or live provider verification is claimed. Remote Git and account-backed workflows require an authorized disposable remote and credentials.
