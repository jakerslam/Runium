# Vibe Code visual tournament

## Build identity

The production HTML loaded `index-Cu3LeOHm.js`. Its embedded version was 0.13.1 and its commit was `5f0a17d86a52349489e91c98470c728bba43e2b7`, matching the fetched main branch at the start of this work.

The owner's localhost on port 5174 served the working directory at `2de1042a3d5020aa48c7cee8ee280dbe2b9bc27e` with uncommitted changes. It has no single commit identity. The tracked diff SHA-256 at inspection was `d0d5371ad7bb21b94d51439b6c38f6a0cb0283c95a3223a7f78c0a7ea432fdf2`. Untracked files are outside that digest. The owner and production tabs contained different projects and histories, so their screenshots are not a locked comparison.

Original owner and production screenshots are saved locally in the owner's visualization folder under `vibe-autopsy`. They contain private project information and are excluded from this repository. Earlier campaign captures remain in [the previous evidence directory](../../quality/evidence/vibe-visual-fidelity/).

## Reference review

Official published interface captures were inspected locally. These are published captures, and the products were not independently operated in identical live sessions.

| Reference | Rendered evidence | Observations |
| --- | --- | --- |
| Codex | [App demonstration frame](https://developers.openai.com/images/codex/video-posters/proactive-teammate-v2.webp) | Centered input and contextual controls establish a clear starting point. This frame covers an empty state. |
| Cursor | [Agent demonstration](https://ptht05hbb1ssoooe.public.blob.vercel-storage.com/assets/changelog/changelog-0-49-2.mp4) and [release notes](https://cursor.com/en-US/changelog/0-49) | Context and model controls sit with the composer. Review is a separate action after the response. The inspected frame shows composition. |
| Claude Code | [Desktop review capture](https://assets.claude.com/470fca7b25e7ebc75147e83b641df5034d9d9be7.png) and [desktop review article](https://claude.com/resources/articles/preview-review-and-merge-with-claude-code) | Status and change totals sit directly above the composer. The capture is a close-up of review controls. |
| Antigravity | [Active agent panel](https://antigravity.google/assets/image/docs/editor/agent_panel_toolbar.png) and [agent panel guide](https://antigravity.google/docs/agent-manager/) | The active conversation sits alongside source, with a concise change summary and review action. The dense editor makes the sidebar especially useful. |

The references cover different states. A fully matched live comparison across all four products remains unverified.

## Tournament

Open [the interactive prototypes](index.html) to inspect the three directions. All use the same example task and retain the Runium shell.

- [A](candidate-A.png) uses a minimal conversation canvas. It is readable and restrained, with less emphasis on project review.
- [B](candidate-B.png) uses a dense engineering workspace and an always-visible review ledger. It suits active inspection but takes space from the conversation.
- [C](candidate-C.png) combines a persistent conversation list, centered reading column, and explicit review cards. It balances reading, inspection and Runium's existing identity.

C was selected and captured before implementation. The target keeps the conversation as the primary surface and opens inspection on demand.

## Comparison

The baseline and implementation captures use 1440 × 900, the same browser, project and two-file review scenario. The implementation scenario additionally includes two prior conversations and uses the target's prompt and response. The project is the real test workspace named My Sandbox.

| Before | Selected target | Implemented |
| --- | --- | --- |
| [Light](before-light.png) | [C](candidate-C.png) | [Light](implemented-scenario-light.png) |
| [Dark](before-dark.png) | [C prototype](index.html) | [Dark](implemented-scenario-dark.png) |

A separate screenshot review found that the initial implementation stretched prose across the workspace and used low-contrast review labels in dark mode. The final version constrains the reading column and adjusts those labels. It retains the real inspection controls and identity labels, which make the header and composer denser than the prototype. The actual activity and file counts reflect real recorded operations and file contents. Historical conversations use the same renderer.

## Verification

The tournament browser test creates prior conversations through the UI, submits a file proposal, renames the active conversation, reviews and accepts changes, then reloads. The provider is mocked deterministically. The existing Vibe browser suite covers onboarding, drafts, keyboard accessibility, execution, review and view switching. Visual evidence tests that require external projects or explicit evidence settings are skipped by default.

Run the scenario with `RUNIUM_TOURNAMENT_EVIDENCE` set to an output directory and `PLAYWRIGHT_BASE_URL` pointing to the local app. The screenshots contain synthetic content only.

Release status is tracked in the associated pull request. Production remains on the verified baseline until the release pipeline deploys a merged revision.
