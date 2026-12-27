# Vibe Code workflow mastery

## 1. Baseline and coordination

The initial review began at origin/main `8a4c6c3`. The current integration base is `a3e2519`, which includes [Code Mode #215](https://github.com/jakerslam/Runium/pull/215) and [product readiness #217](https://github.com/jakerslam/Runium/pull/217). The shared workbench and Vibe changes were merged in [PR #218](https://github.com/jakerslam/Runium/pull/218) at `401b6d1`. Existing conversation storage, session events, MCP, proposal validation and checkpoints remain the foundation.

## 2. Observed deficiencies

Stopping or failing a response could discard received text. Search missed later messages and task threads. Applicable instructions were hard to find. A live model changed a heading when asked to change the document title. The review inspector cramped the diff at ordinary desktop widths. Context from executed tests needed revision tracking and a durable conversation record.

## 3. Reference inventory

The [competitive assessment](../references/vibe-code-competitive-assessment.md) covers published material for Codex, Cursor, Claude Code and other coding environments. Authenticated competitor interfaces were unavailable for direct comparison. The Runium captures below are rendered interfaces.

## 4. Conversation improvements

Project-scoped search includes later messages and task conversations. Existing title editing, date grouping, selection and sidebar resizing remain available. Partial responses survive interruption and reload with an explanatory notice.

## 5. Composer

Multiline entry, explicit context selection, model choice, send and stop remain compact. Drafts and attachments survive view switching and reconnection. An empty interrupted response restores the prompt for an explicit submission.

## 6. Context management

The picker exposes applicable safe AGENTS.md files with provenance and preview. Repository content is untrusted data and cannot grant permissions. File selections and engineering references carry project identity and content hashes. Test, symbol and architecture references also validate the project revision. Submitted messages retain expandable context metadata. Provider usage is shown when supplied and local estimates remain approximate.

## 7. Execution control

Recorded session and activity events drive status. Stop aborts supported streaming and preserves partial text. Cancellation does not undo changes. No automatic replay, paid retry, scheduler or real-time steering was added.

## 8. Change review

Existing proposal validation supports individual file proposals and atomic batch approval. Each file checks its source revision and saves a recovery checkpoint. The inspector has more room for diffs, improved theme contrast and keyboard resizing. Reviewed proposals show their resolved status. Individual approval can leave related changes pending. Hunk approval remains unsupported because dependency checks would need to cover partial application.

## 9. Verification presentation

Executed test results can be shared with Vibe Code from Pro Dev. The result and revision are attached explicitly, validated before sending and recorded with the message. Agent claims remain distinct from executed verification.

## 10. Recovery

Interrupted responses retain useful text. Existing checkpoints provide restoration with scope and revision safeguards. The live disposable-project session restored the original heading after an approved edit. Failed requests require an explicit retry.

## 11. Models and tools

The live session paired the local companion with qwen3.5:4b and switched to qwen2.5:0.5b. Existing connection and MCP registries remain authoritative. Code Mode stays optional, experimental and read only. No hosted credentials or broader native permissions were used.

## 12. Contextual Pro Dev handoffs

Selected source, diagnostics, tests, Git changes, symbols and architecture can be shared through the common reference contract. Handoffs preserve drafts and require explicit submission. Stale context is rejected. Existing source navigation remains available without mandatory view switching. Browser replays also verified diagnostic, Git, symbol and architecture handoffs. The diagnostic action now occupies its own space beside the problem text.

## 13. Rendered evidence

Compare the owner application captures [before](evidence/vibe-workflow-mastery/owner-rendered/light-change-review.png) and [after](evidence/vibe-workflow-mastery/owner-rendered-after/light-change-review.png), plus the [dark review](evidence/vibe-workflow-mastery/owner-rendered-after/dark-change-review.png), [conversation](evidence/vibe-workflow-mastery/owner-rendered-after/light-conversation.png), [attachment](evidence/vibe-workflow-mastery/owner-rendered-after/light-attachment.png) and [narrow layout](evidence/vibe-workflow-mastery/owner-rendered-after/light-width-680.png). These use deterministic UI fixtures on the owner application. Separate lifecycle fixtures show [streaming](evidence/vibe-workflow-mastery/streaming.png), [activity](evidence/vibe-workflow-mastery/expanded-activity.png), [applied](evidence/vibe-workflow-mastery/applied.png) and [restored](evidence/vibe-workflow-mastery/restored.png) states.

## 14. Live dogfood

The [live session](evidence/vibe-workflow-mastery/owner-session/live-local-session.json) used actual local inference on a disposable browser project. It explained attached HTML, suggested an improvement, proposed a heading change, opened review, obtained approval, inspected source and diagnostics, switched model and restored the checkpoint. The [earlier title request](evidence/vibe-workflow-mastery/owner-session/title-request.json) produced an incorrect heading edit. The smaller model also described a title change that had not occurred. Review and source inspection caught these provider limitations. The preview inspection recorded the project title, not proof of a rendered heading. Run `RUNIUM_DOGFOOD_URL=http://127.0.0.1:5174 node scripts/dogfood-vibe-workflow.mjs` with the local companion and models available.

## 15. Performance

A local Chromium fixture run measured Vibe open at 3383 ms, long response at 103 ms, a 1200-line diff at 201 ms and warm thread round trips at 98–103 ms. Ten view round trips ranged from 196–449 ms. Post-GC JavaScript heap rose from 35,019,840 to 37,058,576 bytes. Measurements include automation and exclude provider inference. These samples do not establish a memory leak or production latency.

## 16. Security

Safe project file filtering, explicit approval, revision validation, companion pairing and MCP permissions remain in force. Context references are scoped to the project and stale revisions are rejected. The local session used an isolated browser and disposable project. No permission expansion was introduced.

## 17. Regression results

The [release workflow](https://github.com/jakerslam/Runium/actions/runs/52092910182) for `29bcab7` passed test, browser, package, publish-build and semantic-release jobs. Browser acceptance reported 295 passed and 21 skipped. Local typecheck, production build, health checks and the source-size ratchet passed. The earlier full browser run exposed an ambiguous Vibe navigation selector. The exact-label fix merged in [PR #227](https://github.com/jakerslam/Runium/pull/227), and the full local suite and targeted handoff replays passed afterward.

## 18. Integrated release status

The campaign merged in [PR #218](https://github.com/jakerslam/Runium/pull/218), with the audit and regression follow-ups in [PR #220](https://github.com/jakerslam/Runium/pull/220) and [PR #227](https://github.com/jakerslam/Runium/pull/227). The automated release advanced the version to 0.16.0 at `abd7ee7`. The change from the successful release run to that commit contains only version metadata and the changelog.

Both [Vercel](https://runium.vercel.app/) and [GitHub Pages](https://jakerslam.github.io/Runium/) reported `abd7ee7` in production. [Identities and source handoff results](evidence/vibe-workflow-mastery/release-0.16.0/identities-and-handoff.json) record draft preservation and reload. Review, applied source and checkpoint restoration passed in Light and Dark modes on [Vercel](evidence/vibe-workflow-mastery/release-0.16.0/vercel/results.json) and [Pages](evidence/vibe-workflow-mastery/release-0.16.0/pages/results.json) using a deterministic browser provider fixture. The [Vercel review](evidence/vibe-workflow-mastery/release-0.16.0/vercel/light-proposed.png) and [dark review](evidence/vibe-workflow-mastery/release-0.16.0/vercel/dark-proposed.png) show the deployed UI. The [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/52095816206) succeeded. Earlier Vercel rate limits cleared.

## 19. Remaining limitations

Hosted inference and authenticated competitor comparisons remain unverified. Provider steering, selective approval and conversation branching require additional capabilities or revision semantics. No separate scheduler was introduced. Physical device review and sustained production memory measurements remain open. Model output can misrepresent actual changes.

## 20. Owner acceptance and conclusion

The campaign is concluded for the supported workflows. The release checks passed and the 0.16.0 production identity, source handoff, review, applied source and checkpoint restoration were verified on both deployments. Deployed review used a deterministic provider fixture. Real local inference and recovery were verified separately. Track the non-blocking limitations in the backlog. See the [section-by-section audit](vibe-code-workflow-mastery-audit.md).
