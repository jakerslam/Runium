# Mobile end-to-end dogfood

## Baseline and scope

PRs 277, 278 and 279 were merged before this playtest. PR 281 subsequently
merged as `26b155e`. Its [mobile quality run](https://github.com/jakerslam/Runium/actions/runs/52881188394)
passed. The initial hands-on session used `73431b8`; automated replay is
also run against the updated base. The public Runium site displayed the
Google and GitHub sign-in screens. This verifies outbound navigation only.
No provider credentials were supplied for this session.

The [Pocket Ledger source ZIP](evidence/mobile-dogfood/pocket-ledger.zip)
was authored in the visible Simple Dev editor and exported using its menu.
It includes HTML, two stylesheets and two scripts. It supports adding,
editing, deleting and filtering transactions, totals, validation and a
theme toggle. The preview's storage is project-scoped; exporting source
does not export preview transaction data or theme state.

The automated replay now imports the
[durable-storage version](evidence/mobile-dogfood/pocket-ledger-durable.zip).
It awaits preview storage acknowledgements before updating the displayed
transactions. The original ZIP remains the historical playtest artifact.

## Reproduce

1. Start the development server with the repository's pinned Node and pnpm
   versions. Open a fresh browser profile at the local URL.
2. Continue locally, create a disposable project, and use Project Options →
   Import project to select the ZIP above.
3. Select Simple Dev, choose Split from the workspace layout menu, and run.
   Expand the preview for a comfortable transaction-entry surface.
4. Add an expense, edit its amount, add income, filter by category, delete a
   transaction and change the theme. Reload and check the remaining entries.
5. Edit a script to throw an error, run, inspect Console, undo and run again.
   The source button should point to the script line.
6. Export Source ZIP and import it into another disposable project. Verify
   the source and run the imported project. The preview data stays with its
   original project.
7. In Vibe Code, inspect Chat, Preview, Source and Changes. Connecting a real
   model requires an authorized provider key. Do not use real project data
   for test prompts without permission.

Automated replay:

```sh
pnpm exec playwright test e2e/mobile-expense-dogfood.spec.ts --browser=chromium
pnpm exec playwright test e2e/mobile-expense-dogfood.spec.ts --browser=webkit
RUN_MOBILE_TOURNAMENT=1 pnpm exec playwright test e2e/mobile-input-character-audit.spec.ts
pnpm exec playwright test e2e/vibe-onboarding.spec.ts
pnpm test
pnpm build
```

The first replay exercises the visible import, preview and transaction UI at
320×740, 390×844 and 844×390. Browser automation is not a physical phone.
The Vibe tests use mocked provider responses and cannot establish actual
model quality, changes or authenticated persistence.

## Friction ledger

| Priority / frequency | Reproduction and evidence | Expected / actual | Resolution and verification |
| --- | --- | --- | --- |
| P0 / timing dependent, preview data only | Edit a transaction and immediately reload before the host receives the storage message. | The prior value can return because the preview's synchronous storage call precedes the host write. | Added an awaited preview storage contract and rejected synchronous writes before mutation. Browser replay covers immediate reload after acknowledgement and failed writes. Independent review of the fix remains outstanding. See the durability register. |
| P1 / Chromium form submissions | Import Pocket Ledger, enter a transaction and select Save in Chromium. The WebKit playtest alone missed this. | The submit handler should run. Chromium blocked submission before dispatch because the preview omitted `allow-forms`. | Permit form events in the opaque sandbox and apply `form-action 'none'` to generated previews to block native submission. Browser replay covers transaction handling and blocked external submission. |
| P2 / every WebKit runtime error in the classic script replay | Add `throw new Error("Dogfood intentional error")` at the end of script.js, run and open Console. [Before](evidence/mobile-dogfood/03-console-error.png), [after](evidence/mobile-dogfood/04-console-replay.png). | Expected a readable error and source location. WebKit exposed the generated data URL and buried the error. | Normalize generated script URLs and surface the message and source link. Replayed in WebKit; unit tests cover truncated stacks and ordinary errors. |
| P2 / while creating files | Create a file from Explorer and return to the editor. [Editor](evidence/mobile-dogfood/01-editor.png). | Expected the new file to be ready to edit. Creation and opening required separate actions in the observed workflow. | Select the new file after creation where appropriate; pending product review and regression coverage. |
| P2 / split view with console open | Open Insert and Console in a 390×844 split workspace. [Observed](evidence/mobile-dogfood/06-layout-friction.png). | Expected usable preview space. The combined panels left a narrow strip of preview. | Expand preview for now. [Expanded](evidence/mobile-dogfood/08-expanded-preview.png). Reassess on the merged layout and physical devices before changing panel sizing. |
| P2 / structured editing | Paste a line at the end, undo, then run. | Expected a clear undo boundary. Formatting and paste could leave a duplicate declaration after undo in the observed session. | Replaced the script through the editor and verified execution. Investigate undo grouping with real touch input. |
| P1 / provider and account verification | Open Vibe Code without a connected model, or choose Google/GitHub sign-in. | Real changes and session restoration require an authorized identity or provider. | Mocked Vibe tests cover connection failure and draft restoration. OAuth reached both provider sign-in pages. Owner verification remains. |

## Input tournament

The [character audit](evidence/mobile-dogfood/character-audit.json) uses
the existing five-candidate fixture and types each character separately.
For the variable and CSS declaration tasks, A typed 27 characters, B–E typed
14 each and used one placeholder navigation per task. B and E needed two
controls per task, C and D one. The fixture still allows native typing for C;
its native keyboard transitions are unmeasured. For other candidates the
two-layout estimate treats letters and spaces as one layout and everything
else as another. This is a model, not a measured iOS or Android keyboard.
Timing includes automation and is unsuitable for ranking human speed.

The compact toolbar plus optional palette remains a provisional choice for
space and predictable access. D uses fewer actions in these two tasks,
but contextual ordering and one-handed discoverability need participant
testing. The audit does not measure real scrolling, correction or switching
costs. Reevaluate with physical users before declaring a winner.

## Workflow ratings

These are playtester estimates from the observed emulated session, on a
10-point scale. They are not participant or physical-device ratings.

| Area | Score | Evidence |
| --- | ---: | --- |
| Mobile navigation | 6 | File creation and opening require separate actions. |
| Manual coding efficiency | 6 | Structured insertion reduces typed characters; long edits need scrolling. |
| Keyboard and text editing | 6 | Placeholders and undo work; paste/format boundaries need review. |
| Preview and debugging | 7 | Expanded preview works and error display was repaired. |
| Vibe Code workflow | 5 | Navigation works; live provider behavior remains unverified. |
| Project management | 7 | Source ZIP export and import succeeded. |
| Persistence and reliability | 7 | Reload restored the tracker and preview entries in the test profile. |
| Visual quality | 6 | Split workspace becomes crowded with the console open. |
| Overall | 6 | Suitable for short edits in emulation; sustained phone use remains unverified. |

## Remaining verification

- On an iPhone and Android phone, test native keyboard layout changes,
  safe areas, selection handles, long conversations, landscape, interruption
  and offline recovery. Browser emulation cannot verify these.
- Sign in with Google and GitHub separately on the production site. Confirm
  return to Runium, reload the session, log out, and confirm an existing local
  project remains available. Do not share passwords with the test runner.
- Connect an authorized AI provider to the disposable tracker. Request a
  feature and a bug fix, inspect diffs, reject one proposal and accept another,
  then inspect Simple Dev and reload the conversation.
- Rapid preview edits followed by reload exposed an asynchronous persistence
  gap. See the release-blocking risk in [the incident register](durability-incidents.md).
  A clean automated replay cannot establish physical-device comfort or
  successful OAuth completion.
