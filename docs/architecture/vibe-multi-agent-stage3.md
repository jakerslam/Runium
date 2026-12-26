# Vibe Code — Stage III Architecture Proposal (Awaiting Authorization)

This proposal satisfies Section 30 of **Vibe Code Agent Workspace Evolution**. No concurrent autonomous filesystem execution is implemented without explicit owner approval.

## Goals
Allow multiple `VibeAgentThread` instances under one `VibeDevelopmentTask` to contribute safely without corrupting shared project files.

## Proposed isolation model
- **Git worktrees / branches (native companion):** One branch per executing thread when authorized on a local repository.
- **Proposed patch sets (browser-native):** Keep browser-native Vibe Code strictly proposal-based (`applyVibeProposalBatch` already rejects stale batches after concurrent edits).
- **Provenance:** Record `threadId`, `providerId`, `taskId`, and `baseRevision` on each proposal batch.
- **Integration:** User reviews diffs in the `Changes` surface and explicitly approves merges; no silent last-writer-wins writes.

## Security & resource boundaries
- Separate provider credentials per connection; never pass one provider's key to another.
- Explicit concurrency cap and cancellation per thread.
- Native execution remains disabled in hosted/production builds pending owner security review.
