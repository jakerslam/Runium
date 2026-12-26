# Shared workspace integration and reliability

## Baseline and coordination

The integration baseline is `origin/main` at `967c6233ee6e924a26b312719f176aa9fab63f6a` (0.8.0). Main advanced to 0.10.0 during hosted validation. The integration preserves the merged Pro Dev and Vibe implementations and their updated browser tests. The original working tree contained unrelated changes, so verification and corrections used a separate worktree.

At inspection, [Pro Dev #185](https://github.com/jakerslam/Runium/pull/185) and [local parity #184](https://github.com/jakerslam/Runium/pull/184) both touched the workspace and editor. [Vibe #182](https://github.com/jakerslam/Runium/pull/182) and [export security #183](https://github.com/jakerslam/Runium/pull/183) were also open. The continuity change is limited to shared editor restoration and scroll tracking. Recheck these files when integrating the overlapping branches.

## CI findings

- [Run 51919179597](https://github.com/jakerslam/Runium/actions/runs/51919179597) failed on a workspace revision-conflict assertion. The current baseline passes the runtime conflict tests.
- [Run 51917122050](https://github.com/jakerslam/Runium/actions/runs/51917122050) reported 47 browser failures. Earlier failures included loading and click timeouts. The focused replay identified stale Files toggles in tests that intended to open the explorer. The tests now check the selected state before clicking. The panel geometry assertion follows the sidebar placement.
- [Run 51919885657](https://github.com/jakerslam/Runium/actions/runs/51919885657) included a visual replay click timeout. A timeout alone does not establish a product defect.
- Stable semantic releases previously depended only on unit validation. The release job now depends on the production package, which depends on the browser suite and unit checks. A workflow regression test covers the dependency chain.

## Shared workspace

Switching away from an editor could record a detached scroller's zero offset. Scroll is now remembered while the editor is visible and restored after mounting. Returning to Pro Dev also restores the shared active file in the editor group. Browser coverage exercises selection, scroll, editing and reload across all three views, plus repeated transitions with one preview frame.

The implementation retains the existing local-first project store, editor and preview services. It introduces no second filesystem or preview runtime. The browser replay waits for the local save acknowledgement before reloading because persistence is asynchronous.

The sidebar resize separator now exposes its current value and bounds to assistive technology. Compatible older workbench layouts are migrated, including custom layouts. The file action menu ignores unrelated editor scrolling, which could dismiss it while a file was opening. The existing collaboration foundations and authorization boundaries remain documented in [collaboration readiness](../architecture/collaboration-readiness.md).

## Regression classification

The initial full local run exposed product defects in sidebar accessibility, legacy layout migration and menu dismissal. These received targeted fixes. Other failures came from tests assuming the former Dockview sidebar placement, toggling an already-open activity, querying a duplicate editor after a split, or checking asynchronous preview output before compilation completed. The affected tests now exercise the current sidebar and viewport behavior. The backup test now opens the Import screen and selects Project backup. The theme assertion follows the current light text token.

Browser-only Python and external repository/provider tests depend on their supported runtime or service availability. The browser suite reports skips explicitly. Preview and agent checks in the corpus replay used local or mocked boundaries as described above.

## Dogfood boundaries

Tracked, non-sensitive source samples were imported through the UI in fresh browser contexts. Each sample was navigated, edited and reopened after reload.

| Corpus | Files | Source bytes |
| --- | ---: | ---: |
| Runium | 240 | 2,157,994 |
| PsychMap | 68 | 317,057 |
| Namespace Analyzer | 41 | 480,596 |
| Quark-LM | 17 | 133,922 |
| HexLand | 140 | 1,058,892 |
| Lycium | 240 | 4,165,354 |

These are bounded source samples. Runium and Lycium exceed the selected sample scope. The replay also exercised terminal input and a mocked Vibe provider. Native execution, external dependencies, real provider credentials and complete repository compatibility remain outside this browser-only replay.

The replay initialized browser-local Git for all six samples, sent terminal input and restored a draft after a mocked provider response. Preview frames were observed for four samples. Runium and Lycium had no attached preview frame at the sample checkpoint. Frame presence alone does not verify application execution. Separate browser acceptance tests exercise runnable JavaScript and React projects.

## Rendering and sustained sessions

Light and Dark were inspected at 1440×900 across Simple Dev, Pro Dev and Vibe Code after preview readiness. The global toolbar remained in place, with the view menu on its right. Automated accessibility, geometry and keyboard checks cover the shared surfaces. Native touch and assistive technology still require device testing.

A 12-round Chromium transition sample retained one preview frame throughout. After the first round, DOM nodes and listener counts stabilized at 3,779 and 919. Page heap after forced collection ranged from approximately 35.6 to 38.3 MB over the remaining rounds. This short sample excludes worker and WASM memory and cannot establish long-term leak freedom. Five additional repeated continuity runs exercise source, selection, scroll and persistence.

## Verification

- Unit tests and engineering checks passed locally, including the source-file ratchet and companion setup tests.
- Production builds passed with the existing large-chunk and browser externalization warnings. Type checking and the file-size ratchet were rerun after the final source corrections.
- The full local browser regression run passed 238 tests with 4 skipped in 6.2 minutes. The final unit run passed 486 tests across 115 files. The production build, engineering checks and source-file ratchet passed.
- The first hosted browser run passed 231 tests with 10 skipped and one failure. The failed assertion assumed a stopped preview after a compile error, while the product may retain a previous preview. The test now checks the actual failure report for both cases and passed five repeated runs. A second hosted run exposed a transient Python activity selection during project creation. The test now waits for both the selected activity and the visible runtime panel. Three full Python runtime repetitions passed locally. The reconciled hosted run identified an ambiguous editor locator after a split restored two groups. The assertion now targets the second group and verifies its persisted content. Release commit identity and hosted validation are recorded in the integration PR checks and release workflow.
