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

The integrated unit suite passed 565 tests with 1 skipped. Typecheck, production build, health checks and the source-size ratchet passed locally. Contextual handoff browser tests passed, including an executed test result surviving reload and a stale selection being rejected. Browser coverage also includes lifecycle, source import, continuity, performance, owner light and dark rendering, accessibility and Code Mode. A browser run overlapping a build encountered a hot-reload navigation failure and passed on an isolated server retry. The [main release run](https://github.com/jakerslam/Runium/actions/runs/52080495969) passed unit tests and build. Its browser suite had 293 passes, 21 skips and one failure from an obsolete Tailwind settings selector. The selector was updated to use the current settings helper and all four Tailwind tests passed locally. The follow-up PR checks cover the correction.

The full local browser run on the merged code produced 294 passes, 21 skips and one failure from a partial Vibe Code button name. The selector now requires the exact navigation label. The project draft test and six contextual handoff tests passed after the fix.

## 18. Integrated release status

The [current owner identity](evidence/vibe-workflow-mastery/current-owner-application-identity.png) records the local application at http://127.0.0.1:5174, version 0.15.0-dev, environment production, build identity `9c3a04a` with local changes. It was served from this workspace with live updates. The generated identity records the build-time commit and does not identify every subsequent edit. A separate [compiled production preview smoke](evidence/vibe-workflow-mastery/production-preview-smoke.json) passed draft, source handoff and reload checks. The [Vercel production application](https://runium.vercel.app/) returned HTTP 200 and its [current identity](evidence/vibe-workflow-mastery/vercel-review/application-identity.png) reported version 0.15.0 at `38a4ff2` with local changes. The [source handoff and reload smoke](evidence/vibe-workflow-mastery/vercel-review/source-handoff.json) passed. The [deployed review and recovery replay](evidence/vibe-workflow-mastery/vercel-review/results.json) passed in light and dark themes using a deterministic browser provider fixture. The [earlier identity](evidence/vibe-workflow-mastery/public-application-identity.png) recorded version 0.14.0 at `a3e2519` during the rate limit. The [GitHub Pages deployment](https://jakerslam.github.io/Runium/) succeeded from merge `401b6d1` and reported version 0.15.0-build.187. Its [identity](evidence/vibe-workflow-mastery/pages-application-identity.png) and [source handoff and reload smoke](evidence/vibe-workflow-mastery/pages-production-smoke.json) were verified in the live application. [Light and dark review captures](evidence/vibe-workflow-mastery/pages-review/results.json) used a deterministic browser provider fixture. The Vercel deployment subsequently completed successfully.

## 19. Remaining limitations

Hosted inference and authenticated competitor comparisons remain unverified. Provider steering, selective approval and conversation branching require additional capabilities or revision semantics. No separate scheduler was introduced. Physical device review and sustained production memory measurements remain open. Model output can misrepresent actual changes.

## 20. Owner acceptance and conclusion

The campaign's supported workflows were implemented, merged and verified locally and on the GitHub Pages deployment. The deployed light and dark review flow passed with a deterministic provider fixture. Real local inference and recovery were verified separately. The Vercel production identity, source handoff, review, applied source and checkpoint restoration were verified on the merged application. Track the non-blocking limitations in the backlog. See the [section-by-section audit](vibe-code-workflow-mastery-audit.md).
