# Vibe Code workflow mastery

## 1. Baseline

Started from `origin/main` at `8a4c6c3b10c2f79874fa4beee85e969fd797ef72` after fetching. The workspace moved to that commit during the review. Existing uncommitted work in the shared workspace was retained. Open PRs at inspection: [#215 Code Mode](https://github.com/jakerslam/Runium/pull/215) and [#217 product readiness](https://github.com/jakerslam/Runium/pull/217).

Reviewed the [visual design](../design/vibe-code.md), [connection redesign](connection-ux-redesign-siege.md), [daily driver](daily-driver-readiness-siege.md), conversation repository and session events, MCP read paths, proposal validation and checkpoints. Code Mode remains experimental and read only; this work does not expand its permissions.

## 2. Observed deficiencies

Stopping or failing a response discarded all received text. Search matched titles and the first user message only, including in task groups. Applicable repository instructions were difficult to locate. A live local model also proposed a larger rewrite than the requested title change; review remains necessary. Its applied response still displayed “Awaiting approval”; reviewed activity now updates to “Changes reviewed” when the final proposal is resolved.

## 3. Reference inventory

The [existing assessment](../references/vibe-code-competitive-assessment.md) covers Codex, Cursor, Claude Code, Replit, Bolt, Lovable and OpenHands publisher materials. Those sources are documentation, not authenticated competitor replays. Runium screenshots below are rendered application evidence.

## 4. Conversations

Search now checks all message text within the current project, including task threads. Existing title editing, date grouping and sidebar resizing remain in use. Interrupted responses retain received text and show a recovery notice; an empty response restores the prompt without leaving an empty turn.

## 5. Composer

The compact composer retains multiline input, explicit attachment selection, model choice, send and stop. Existing draft persistence and view switching were exercised by browser regressions. A stopped prompt is restored for an explicit next submission.

## 6. Context

The context picker now lists safe `AGENTS.md` files along the active file's ancestor path, with file identity and an expandable preview. Selection is explicit. Repository content remains untrusted context and grants no permissions. The existing local token estimate is approximate; provider usage is shown only when supplied.

## 7. Execution control

Existing recorded session and activity events drive the UI. Stop aborts the supported stream; it does not roll back applied changes. No automatic queue, replay or additional execution authority was introduced.

## 8. Change review

Existing proposal validation, revision checks, file diffs and explicit approval remain in use. Whole batch review is available. The live model's title request produced a proposal with 23 additions and 2 deletions in one run, illustrating why review matters. No hunk approval was added without dependency validation.

## 9. Verification presentation

Existing recorded operations and review statuses remain visible. Model statements alone are not verification. The browser replay verified source after approval; no test execution by the model is claimed.

## 10. Recovery

Partial text survives cancellation and reload in the new browser regression. Existing checkpoints and stale proposal guards remain responsible for restoration and conflicts. Failed requests require an explicit retry.

## 11. Models and tools

The live local session used the existing companion pairing flow and `qwen3.5:4b` through Ollama. Provider selection and MCP permissions remain in their existing registries. No hosted provider credentials were used. Model capabilities and tool access remain limited by the selected integration.

## 12. Pro Dev handoffs

Source navigation and shared project state were exercised by the existing cross view replay. Contextual handoffs continue through existing file and diagnostic selection. Branching, general steering and a new instruction scheduler remain backlog items.

## 13. Screenshots

See [streaming](evidence/vibe-workflow-mastery/streaming.png), [proposal](evidence/vibe-workflow-mastery/proposed.png), [activity](evidence/vibe-workflow-mastery/expanded-activity.png), [applied](evidence/vibe-workflow-mastery/applied.png), [restored](evidence/vibe-workflow-mastery/restored.png), [narrow](evidence/vibe-workflow-mastery/narrow.png) and [live local session](evidence/vibe-workflow-mastery/live-local-session.png). The lifecycle screenshots use a deterministic provider fixture; the live session uses real local inference and predates the activity label fix. These are not equivalent before/after images.

## 14. Dogfood

The [live record](evidence/vibe-workflow-mastery/live-local-session.json) records pairing, explanation, suggested improvement, proposal review, approval in a disposable browser project and inspection of the applied title. Run `node scripts/dogfood-vibe-workflow.mjs` with Ollama and the named model installed. The [source import replay](../../e2e/vibe-runium-dogfood.spec.ts) uses a fixture provider and exercises an actual tracked source file across views.

## 15. Performance

One local Chromium fixture run measured Vibe open 3383 ms, long response 103 ms, 1200 line diff 201 ms and warm thread round trips 98–103 ms. Ten view round trips ranged 196–449 ms; post-GC JS heap rose from 35,019,840 to 37,058,576 bytes. Timings include browser automation; fixture response time excludes real inference. These samples do not establish a memory leak or production latency.

## 16. Security

Project file filtering, explicit review, revision validation, companion pairing and existing MCP boundaries were retained. Instruction discovery only uses safe files in the active file's ancestry. The live session used an isolated browser and a companion started for the replay, then closed both.

## 17. Regression results

Typecheck, production build, health checks and file size ratchet passed. Unit suite: 558 passed, 1 skipped. Browser: lifecycle, source import dogfood, continuity and three performance cases passed. The existing server on port 5189 served a different worktree, so workspace checks used a separate server.

## 18. Integrated release

The current workspace built successfully. The existing local preview at `http://127.0.0.1:5189` reported `0.12.0-dev`, commit `2be5ae4c90f9d2882b3c62b7a474380291a08a50` in About Runium; [identity capture](evidence/vibe-workflow-mastery/local-preview-identity.png). It does not contain these changes. No release or deployment was performed.

## 19. Remaining limitations

Live hosted inference, authenticated competitor UI comparisons and a sustained production session remain unverified. Real time steering depends on provider support. Partial approval and conversation branching need additional revision semantics. The live model did not reliably constrain edits to the requested scope. The rendered review used Chromium; physical device review remains open.

## 20. Owner acceptance

Campaign status: implementation and local verification complete; integrated release acceptance remains pending. Review the live proposal evidence, integrate the shared workspace changes, then verify the owner accessible build identity, light and dark views, recovery and release checks on that build before declaring release acceptance.
