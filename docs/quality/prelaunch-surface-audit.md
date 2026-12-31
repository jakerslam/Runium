# Pre-launch surface audit

## Scope and evidence

Reviewed 2026-12-30 in fresh Chromium contexts. Production was https://runium.vercel.app/ at the time of capture. Desktop was 1440 × 900 in light and dark; mobile was 390 × 844 in light. Screenshots are in [prelaunch audit evidence](evidence/prelaunch-audit/). The browser used disposable local profiles and the Counter example. No account credentials, owner projects, live AI, publishing, or production writes to an external service were used. Creating an example stored data in the disposable browser context only.

The production alias was reachable, but the deployment SHA was not independently established in this pass. Local home screenshots are separately marked `local-home-*` from http://localhost:5193 and show the proposed working-tree change. They do not establish deployment. Earlier [production verification](production-verification.md) and [independent assessment](independent-quality-assessment.md) describe their own historical snapshots.

Scores below are preliminary reviewer judgments of observed or previously documented behavior, on the campaign's 10-point scale. A dash means this pass did not inspect enough to score. Targets are 9 except mobile 8.5. No aggregate launch score is assigned. This audit does not establish physical touch, screen-reader behavior, authenticated service availability or independent review of subsequent fixes.

| Surface | Current / target | Evidence and weakness | Reference / action |
| --- | --- | --- | --- |
| Welcome and authentication | 7 / 9 | Production welcome offers local access and explains browser storage. Sign-in buttons visible; provider round trips untested. Modal obscures the home screen on first visit. | Replit onboarding. Verify provider configuration, failure and recovery on the deployed SHA. |
| Home / Overview | 7 / 9 | Production says “Three ways to develop” and omits Visual Dev although the workspace offers it. Hero makes mobile cards fall below the fold. Local change lists all four and compacts mobile actions. | Linear hierarchy. Verify corrected copy after deployment; review mobile vertical density. |
| Library / cards / thumbnails | — / 9 | Existing [thumbnail evidence](project-library-thumbnails.md) describes prior work. No populated production library inspected here. | Replit project discovery. Test HTML, framework, missing-preview and large library states. |
| Create / import / templates | 7 / 9 | Try an example opened a functioning workspace on desktop and narrow viewport. Other import paths and failure states remain unverified in production. | Replit quick start. Exercise local folder, ZIP, public and authorized private repository fixtures. |
| Simple Dev | — / 9 | Narrow workspace screenshot shows a compact file list and Editor / Preview / Split navigation. Full edit and recovery loop not replayed in this pass. | CodePen immediate feedback. Replay edit → run → preview and errors at narrow width. |
| Pro Dev | 7 / 9 | Production workspace shows dense but legible editor, preview and bottom panel. Workspace layout label truncates to “Default developm…”. | VS Code. Verify menu discoverability and keyboard resizing under crowded layouts. |
| Vibe Code | 7 / 9 | Disconnected state has an explicit Connect AI action and visible composer; much of the central area is empty. No live provider request was made. | Replit Agent / Cursor. Verify real streaming, proposal review and recovery with an authorized key. |
| Visual Dev | 7 / 9 | Canvas, layer search and property inspector appear together. Initial blank inspector explains selection; large canvas contains a small example object. | Figma contextual editing. Verify selected object, source synchronization and recovery on representative projects. |
| AI connections / external agents / OmniRoute | — / 9 | Prior [connection redesign](connection-ux-redesign-siege.md) records work. Provider and OmniRoute live status not established here. | Use clear connection, billing and unavailable states. Keep unverified integrations gated. |
| Git / import / publishing / sharing | — / 9 | Prior [Git durability](git-durability-autopsy.md) and production verification cover earlier fixtures. No live repository mutation or publish attempted. | Verify authorization, conflict recovery and deployment lineage on disposable repositories. |
| Terminal / console | — / 9 | Pro Dev exposes bottom panel tabs. Earlier [terminal review](terminal-docking-review.md) covers interaction constraints. | VS Code. Test long commands, scrolling, focus and error recovery. |
| Explorer / menus / dialogs | 7 / 9 | Explorer hierarchy and file actions are visible in Pro Dev. Full keyboard and nested menu states untested in this pass. | VS Code. Check focus return and hover states across themes. |
| Settings / profile / feedback | — / 9 | Navigation exposes these entry points. Complete workflows not exercised in this pass. | Check local versus signed-in state, validation, and cancellation. |
| Mobile | 7 / 8.5 | Narrow home and example workspace fit viewport; primary actions stack and Pro Dev is absent from the mode selector. Physical touch and software keyboard not tested. | CodePen / Replit. Test landscape, actual keyboard, safe areas and file navigation. |
| Loading / empty / error / success | — / 9 | Welcome, disconnected AI and unselected inspector observed. Loading and failure matrices incomplete. | Capture failures and recovery using disposable fixtures before scoring. |

## Friction ledger

| Priority | Finding | State |
| --- | --- | --- |
| P2 | Home copy omits Visual Dev while workspace exposes it. | Local correction verified in both themes and narrow Chromium. Production still needs deployment verification. |
| P2 | Mobile home mode cards require scrolling to reach the fourth card. | Local hero actions compacted. At 390 px secondary buttons fit in one row. At 320 px they stack to prevent wrapped labels. Automated checks pass without document overflow at both widths. |
| P2 | Pro Dev workspace layout label truncates at 1440 px. | Observed in production screenshot. Verify accessible full label and consider flexible sizing. |
| P1 verification gap | Real provider streaming and proposal recovery not verified with credentials in this pass. | Requires authorized test connection. Do not label disconnected UI as end-to-end AI verification. |

## Launch gates

| Gate | Status | Required evidence |
| --- | --- | --- |
| Visual | Open | Review remaining surfaces in both themes, crowded projects and failure states; independent reviewers must justify scores. |
| Functional | Open | Replay create, import, edit, run, save/reopen, Git, export and recovery on the intended release. No P0 data-loss defect may remain. |
| Onboarding | Partial | Local continuation and example creation observed. Verify configured Google/GitHub and AI flows, including failures. |
| Reliability and security | Open | Confirm exact deployment SHA, persistence/recovery, account isolation, credential handling and any shared inference limits. |
| Owner approval | Pending | Owner review required before public advertising or broad acquisition. |

## Release and review status

At the time of this audit, the correction was local and unverified in production. Independent review of the final selector adjustment and physical-device testing remain pending. Existing historical evidence does not automatically apply to the current working tree.

## Screenshot index

- [Production welcome light](evidence/prelaunch-audit/production-light.png), [dark](evidence/prelaunch-audit/production-dark.png), [mobile](evidence/prelaunch-audit/production-mobile.png)
- [Production home light](evidence/prelaunch-audit/home-light.png), [dark](evidence/prelaunch-audit/home-dark.png), [mobile](evidence/prelaunch-audit/home-mobile.png)
- [Production workspace light](evidence/prelaunch-audit/workspace-light.png), [dark](evidence/prelaunch-audit/workspace-dark.png), [mobile](evidence/prelaunch-audit/workspace-mobile.png)
- [Production Vibe light](evidence/prelaunch-audit/vibe-light.png), [dark](evidence/prelaunch-audit/vibe-dark.png)
- [Production Visual light](evidence/prelaunch-audit/visual-light.png), [dark](evidence/prelaunch-audit/visual-dark.png)
- [Local 320 light](evidence/prelaunch-audit/local-home-320-light.png), [dark](evidence/prelaunch-audit/local-home-320-dark.png), [390 light](evidence/prelaunch-audit/local-home-390-light.png), [dark](evidence/prelaunch-audit/local-home-390-dark.png)
- [Local corrected home light](evidence/prelaunch-audit/local-home-light.png), [dark](evidence/prelaunch-audit/local-home-dark.png), [mobile](evidence/prelaunch-audit/local-home-mobile.png)
- Final local home at [320 light](evidence/prelaunch-audit/final-home-320-light.png), [320 dark](evidence/prelaunch-audit/final-home-320-dark.png), [390 light](evidence/prelaunch-audit/final-home-390-light.png), [390 dark](evidence/prelaunch-audit/final-home-390-dark.png), [1440 light](evidence/prelaunch-audit/final-home-1440-light.png), [1440 dark](evidence/prelaunch-audit/final-home-1440-dark.png).
- Local corrected Pro Dev [light](evidence/prelaunch-audit/local-pro-light.png) and [dark](evidence/prelaunch-audit/local-pro-dark.png).
