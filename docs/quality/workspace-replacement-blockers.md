# Workspace replacement blockers

## Full Runium clone

Cloning the public Runium repository through Source Control exceeded the
4 MiB gateway transfer limit in a live browser replay. The gateway now returns
an explicit limit error before sending a partial pack, and Source Control
suggests a source ZIP or an authorized local Git workflow. Full Git history
through the hosted gateway remains unavailable for this repository. The
complete tracked-source ZIP replay covers editing and restoration separately.

This register describes the supported local workspace, not a replacement for every
feature of a desktop IDE. Status is scoped to the reproduction below.
See the [formal closure](local-development-finalization-closure.md) for
successor ownership and the latest verification.

| Priority / status | Reproduction and impact | Cause | Required capability / correction | Verification |
|---|---|---|---|---|
| P1, partially resolved | Large projects can still pause the interface during hydration and save. HexLand exceeds the retained-size limit. | Bodies and history are separate. #206 loads editor bodies on demand for 200+ files. Project-wide operations can still hydrate all source; worker updates are incremental after initial load. | Daily Driver Readiness owns lazy hydration, further latency improvements and asset scaling. | [Storage and repository evidence](local-finalization-register.md) covers 10,000 files / 250 MiB and six tracked repositories. |
| P1, complete for JS configuration | Open a JS project with jsconfig.json path aliases and checkJs; earlier language service ignored its configuration. | Only tsconfig was selected. | Read jsconfig when tsconfig is absent; use project files in the existing TypeScript worker. | Cross-file alias and precedence unit regression in codeStudioTypeScriptService.test.ts. |
| P1, complete for session navigation | Navigate to a symbol, switch files, then return to the selection or last edit. Previously selection could leak to another file and symbol history was absent. | Selection lacked a document ID; history tracked only file IDs. | Track document positions separately per project and bind selection to its file. | Workbench history unit tests and browser navigation/continuity suite. |
| P1, external / gated | Attempt to execute an arbitrary server, shell or native debugger in a hosted workspace. | Browser execution is sandboxed; the private local companion is deliberately gated and does not provide an arbitrary shell or native debugger. | Independently reviewed native authorization and adapters, with explicit user grants. | Native negative tests; see [security readiness](../native-runtime/security-readiness.md). |
| P1, external | Ask a hosted model to propose an edit without a configured authorized connection. | Credentials and provider access are external. | Configure an authorized connection and verify streaming, cancellation, review and recovery against the real service. | Fixture coverage exists; [Vibe verification](vibe-completion-verification.md) records prior local model evidence. |
| P2, supported subset / deferred | Stage text hunks for tracked files; line blame, native Git hooks and shell commands remain unavailable. | Browser Git and bounded terminal implement a subset; no host Git CLI integration. | Text hunk staging uses revision checks. Blame and native hooks require a future authorized adapter. | Browser Git protocol and publication tests cover implemented operations; real remote tests require authorized repository access. |
| P2, deferred | Debug native processes or inspect arbitrary language server semantics. | Browser JavaScript stepper and TypeScript worker do not implement native DAP/LSP. | Add real authorized adapters when execution and trust boundaries permit. | Existing stepper, source map, test discovery and progress tests cover browser behavior. |
| P2, external | Start the companion for a full-stack project on a restricted network. | Package installation requires access to the locked dependencies. | Supply a trusted available package store or approved registry access. | The [trusted macOS fixture replay](../native-runtime/evidence/results.json) passed with an installed pnpm on PATH. Restricted environments still need the locked packages available locally; other platforms remain unverified. |
| P2, deferred | Run multiple agents writing concurrently to one workspace. | Participant identity and proposals do not provide isolated worktrees or integration. | Require scoped worktrees, revision conflict detection, explicit integration and independent permission grants. | Existing proposal review and collaboration tests; concurrent writes are not enabled. |
