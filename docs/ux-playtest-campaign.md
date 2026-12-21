# Runium UX Playtest Campaign

Repeat this playbook in three Dogfood → Autopsy → Polish → Replay cycles. Use the rendered app in a browser and create projects through its controls. Do not seed storage or bypass workflows. Keep user data and customized layouts intact.

## Representative workflows

1. Simple Dev: create and refine a responsive landing page; save and export it.
2. Interactive JavaScript: add behavior, trigger a runtime error, inspect console, recover, and verify preview.
3. Advanced Dev: create a multifile TypeScript app and a component-based React app; navigate files, test imports, debug, and persist.
4. External package/assets: add a dependency and local asset, preview, export, and reimport.
5. GitHub: import a repository only when authorized; edit, commit, and verify persistence.

## Evidence to record

For every issue record objective, reproduction, expected and actual behavior, interaction count, severity (1–5), estimated frequency (1–5), proposed fix, and before/after evidence. Capture screenshots when layout or feedback is involved. Score each workflow from 1–10 on discoverability, responsiveness, efficiency, visual clarity, consistency, recovery, and overall usability. Note elapsed time, clicks, errors, and viewport.

## Cycle gates

1. Dogfood the workflows and establish baseline scores.
2. Autopsy the most frequent/high-impact friction; distinguish observed evidence from assumptions.
3. Polish a small number of fixes in the existing architecture.
4. Replay the same steps and viewport; compare clicks, time, errors, screenshots, and scores.
5. Add regression coverage for interaction changes and run the suite/build when shipping a completed cycle.

Repeat all five gates at least three times. Record blocked workflows explicitly; never count an attempted action as a successful workflow. Do not publish or push without authorization.

## Cycle register

| Cycle | Workflow exercised | Baseline → replay | Friction fixed | Evidence |
|---|---|---|---|---|
| 1 | Simple Dev counter starter; preview, layout, save controls | In progress | — | Local rendered app, 2026-12-20 |
| 2 | Pending | — | — | — |
| 3 | Pending | — | — | — |

## Competitive campaign checkpoint — 2026-12-21

The companion [competitor pain register](research/competitor-pain-points.md) contains 42 distinct findings across 15 products, and the [competitive advantages tracker](quality/competitive-advantages.md) records ten ranked opportunities. Evidence types and resolution status are labeled per finding; reports are not treated as market prevalence.

### Hands-on and Runium replay evidence

| Workflow | Baseline / direct observation | Change and replay | Measure and limit |
|---|---|---|---|
| JSFiddle signed-out counter | At 1280×680, edited the HTML, JavaScript, and CSS panes, ran the fiddle, then clicked the result counter: 5 recorded interactions to reach a working 0→1 counter. No account was needed for this preview. A sponsored overlay covered part of the result pane. | A Runium mode round trip retained the selected JavaScript file/source and the preview count (2) when switching Simple Dev → Advanced Dev → Simple Dev. | No shared starting project or equivalent save/publish step, so elapsed time and completion speed are not compared. No JSFiddle project was saved or published. |
| Runium default JavaScript starter | Advanced Dev initially displayed six TypeScript diagnostics for nullable DOM elements and numeric text assignment in the shipped counter starter. | Added null guards and explicit text conversion; the visible Advanced Dev problems panel now reports “No problems found.” | Browser regression asserts the default starter has no reported problems. This is the starter only; it does not cover all templates. |
| Workspace recovery from Project Library | Before this change, starting from Project Library took three clicks: open a project, open Project Options, then choose Back up workspace. Per-project ZIP export was not available in the library. | Backup and restore are now directly available in Project Library; each project also has an Export ZIP action. | Workspace backup path fell from 3 clicks to 1 (67% fewer); project ZIP export is now 1 click from its row. No elapsed-time sample was captured. |
| Browser storage visibility | Project Library did not surface browser usage/quota or persistence status. | It now displays the browser estimate and persistence status and lets the user request persistent storage. | E2E uses a controlled browser Storage API response to verify the estimate, permission request, and updated status. Actual quotas and persistence decisions vary by browser/profile. |

### Bounded improvements shipped in this campaign branch

1. Show the browser-reported local storage usage and quota in Project Library.
2. Show persistent-storage state and expose the browser permission request with its result.
3. Add direct workspace backup download from Project Library.
4. Add validated workspace restore as new project copies, with existing projects preserved.
5. Add per-project source ZIP export directly in the library.
6. Repair the default JavaScript counter starter so its Advanced Dev diagnostics are clean.
7. Keep file and workbench tab close controls outside their tab lists, and bring the empty Problems message above the AA contrast threshold.

The test and build totals, repeatable startup/preview/file-switch measurements, and release verification are recorded in [the developer experience assessment](quality/developer-experience.md) after the final branch checks. These are local Runium results. The signed-out JSFiddle observation is deliberately not presented as an apples-to-apples performance win.

## Initial friction register

| Objective | Reproduction | Expected | Actual | Interactions | Severity / frequency | Proposed improvement | Before/after |
|---|---|---|---:|---:|---|---|
| Understand first workspace state | Open local app and wait for workspace | Loading feedback resolves promptly into an actionable editor | Brief “Loading Runium…” state, then starter project appears | 0 | 2 / 5 | Measure cold start and make load transition clearly bounded; retain useful starter content | Pending |
