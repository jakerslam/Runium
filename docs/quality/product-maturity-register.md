# Runium — Product Maturity Register (Alpha → Private Beta)

- **Source commit:** `a7018b2` (`origin/main`, plus local Fluidity & Micro-Polish fixes)
- **Open PRs at snapshot:** 0
- **Related records:** [Local parity closure report](../parity/local-parity-closure-report.md), [Terminal CLI matrix](../parity/terminal-cli-matrix.md), [Technical debt register](../architecture/technical-debt-register.md), [Native Runtime I](../native-runtime/architecture.md)

## Maturity levels

- **L1 — Demonstrated:** Isolated prototype exists.
- **L2 — Implemented:** Present in the integrated product.
- **L3 — Verified:** Representative behavioral tests pass.
- **L4 — Reliable:** Normal workflows, failure cases, and recovery are verified.
- **L5 — Mature:** Dependable in production with independent user evidence.

## Evidence-based scorecard

| Area | Level | Evidence | Remaining gap for Private Beta |
| --- | --- | --- | --- |
| **Simple Dev** | L2–L3 | Configurable editor panels, visual layout preset picker (`SimpleDevLayoutPicker.tsx`), right-aligned `⤢ ×` header actions, P0 `triggerRun()` snapshot fix (#141). | Full edit → immediate Run → preview DOM Playwright matrix. |
| **Advanced Dev** | L3 | Dockable workbench, unified bottom panel labels (`Console`, `Output`, `Tests`), merged terminal row (#139), halved default height (`layoutStorageKey` v2, #142), `CodeStudioBuildExtras.tsx` extraction (#138), `Copy path` in Explorer, Tests panel `onCreateTestFile` fix, Explorer folder collapse state continuity on file/folder creation. | Shared inline tab-bar actions wired via `renderGroupActions`. |
| **Terminal CLI** | L3 | `e2e/terminal-quality.spec.ts` (1/1, 9.4s), `browserFilesystemTerminal.test.ts` (3/3), `terminalSessionService.test.ts` (3/3), `terminalInput.test.ts` (2/2), `wc`/`sort`/`uniq`/`grep -i/-n` (#144). | `find -name`, `grep -r`, `&&` chaining, browser `git` CLI in terminal. |
| **Vibe Code** | L2 | Shared Explorer panel, 75% chat width, centered composer, provider connections. | End-to-end streaming + diff-apply/undo acceptance test. |
| **Supabase Integration I** | L2–L3 | Stage 1 merged (#145): connection manager, URL/key validation rejecting `sb_secret_`/`service_role`/`postgres://` (`supabaseConnections.test.ts` 4/4), Home card. | Stage 2–5: `@supabase/supabase-js` resolver check, starter template + RLS SQL, live disposable-project dogfood. |
| **Native Runtime** | L1 | Experimental loopback companion with three-way hash comparison and security threat model. | Owner security review & approval before any public activation. |
| **Architecture & Debt** | L3 | `scripts/check-file-size.mjs` enforces 2,000 LOC ceiling; `CodeStudioWorkspace.tsx` shrunk by 43 lines net in #138. | Ongoing incremental extraction out of `CodeStudioWorkspace.tsx`. |
| **Release Engineering** | L2–L3 | Conventional Commits, file-size ratchet, semantic release, GitGuardian active. | External Vercel rate limit on preview deploys; fast browser smoke gate before full acceptance suite. |
| **Independent Usability** | L1–L2 | No independent external reviewer sessions recorded yet. | Recruit independent developers after P0/P1 acceptance tests pass. |

## Prioritized blocker register

| Priority | Item | Status |
| --- | --- | --- |
| **P0** | Edit → immediate Run → preview DOM acceptance test (Vanilla HTML/CSS/JS, React/TS, syntax error recovery, cross-view switch) | Open (code fix #141 merged; test matrix pending) |
| **P1** | Supabase Integration I Stages 2–5 (SDK resolution, starter template + RLS SQL, live dogfood) | Open (Stage 1 #145 merged) |
| **P1** | Native companion public activation | Gated (requires explicit owner security approval) |
| **P2** | Wire `renderGroupActions` in `CodeStudioWorkspace.tsx` for inline bottom-panel actions | Open |
| **P2** | Terminal `find -name`, `grep -r`, `&&` chaining | Open |

## Private Beta acceptance gate

Runium is **not yet ready to declare Private Beta** until:
1. The P0 edit → immediate Run → preview DOM Playwright matrix passes on `main`.
2. Supabase Stages 2–3 are implemented and verified (deterministic CI + optional live test).
3. At least one independent developer completes the Create → Edit → Run → Observe → Save → Reopen loop without assistance.

## Core freeze review — 2026-12-29

The historical register above is retained as evidence of its original snapshot. The current review below distinguishes automated coverage from independent production evidence.

| Area | Evidence / remaining gap |
| --- | --- |
| Simple Dev | Existing cross-view and browser regression coverage; independent first-use observation pending. |
| Pro Dev | Editor, terminal and Git regression coverage; real large repositories remain a dogfood priority. |
| Vibe Code | Existing connection and proposal tests; live provider variability remains. |
| Visual Dev | Source and browser core tests; bounded JSX, SVG and layout edits. Independent rendered review covered light desktop only. |
| Home | Library, navigation and onboarding browser coverage; external activation unmeasured. |
| Development Coordination | Assignment and integration tests; recurring real team usage unmeasured. |
| MCP | Permission and interoperability tests; external agent adoption unmeasured. |
| Agent Collaboration | Authorization and proposals covered; independent workflow acceptance pending. |
| Authentication | Optional identity and isolation coverage; production owner configuration remains separate. |
| Git | Durability and conflict tests; monitor recovery in real repositories. |
| Runtime | Browser compiler coverage; native execution remains private. |
| Persistence | Revision and recovery tests; continue cross-tab and failure review. |
| Performance | Measurements depend on document size and hardware; maintain representative baselines. |
| Accessibility | Automated checks cover representative views; manual assistive technology review remains. |
| Security | Sandbox and permissions tested; independent security review remains ongoing. |
| Onboarding | Creation and import workflows covered; genuine first-session evidence pending. |
| Retention | No verified recurring external users recorded; target five within a 30-day observation period. |

See [feature freeze](../product/feature-freeze.md) and [Visual Dev completion](visual-dev-core-completion.md).
