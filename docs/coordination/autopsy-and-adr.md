# Runium Development Coordination — Autopsy, Acquisition Tournament & ADR

**Status:** PR 1 (Read-only coordination overview & foundational model)  
**Date:** 2026-12-24  
**Base commit:** `ba1e6e7` (`origin/main`)

## 1. Merge Failure Autopsy (Case Study: PR #99)

### Confirmed root causes
1. **Stale base branch (169 commits behind `origin/main`):** PR #99 (`codex/fix-vibe-provider-function`, commits `43da39b` and `9cb3670`) branched from `17279a0` while `origin/main` advanced to `ba1e6e7` across PRs #85–#95. Merging `origin/main` produced **17 conflicts**, including binary evidence PNGs (`docs/design/evidence/product-identity-advanced-820.png`, `terminal-realistic-1440.png`), `src/App.tsx`, `src/components/ProjectLibrary.tsx`, `src/components/Utilities/CodeStudioWorkspace.tsx`, `src/components/Utilities/CodeStudioEditorGroup.tsx`, `src/components/Utilities/CodeStudioVibeWorkspace.tsx`, `src/components/Workbench/DockableWorkbench.tsx`, `src/shell.css`, and multiple e2e specs.
2. **Duplicate work bundled into one branch:** While `codex/fix-vibe-provider-function` accumulated 92 modified/added files (Gemini provider support, editor tabs/splits, `/workspace` routing, screenshots, e2e changes), `main` independently merged Home root navigation (`c5f21ac`, PR #95), Vibe onboarding (`4ef29e2`, PR #92), editor recovery (`0ae8670`, PR #94), and companion connectivity (`c28c4d0`, PR #93).
3. **CI / Playwright failure before merge:** GitHub Actions run `#51620103616` on `9cb3670` passed unit tests and build locally, but failed **5 of 123** browser acceptance tests (`e2e/compiler-public-workflows.spec.ts:8`, `e2e/dogfood-campaign.spec.ts:21`, `e2e/dogfood-campaign.spec.ts:324`, `e2e/shared-sidebar-navigation.spec.ts:32`, `e2e/workspace.spec.ts:181`).
4. **Shared architectural hotspot contention:** Analysis of the last 100 commits on `origin/main`:
   - `e2e/project-lifecycle.spec.ts` (11 commits)
   - `docs/github-agent-integrations/assessment.md` (8 commits)
   - `src/components/Utilities/CodeStudioWorkspace.tsx` (7 commits)
   - `src/components/ProjectLibrary.tsx` (7 commits)
   - `scripts/verify-local-mcp.mjs` (5 commits)
   - `experimental/native-runtime/server.mjs` (5 commits)
   - `src/components/Utilities/AiConnectionPanels.tsx` (4 commits)
   - `.github/workflows/project-home-replay.yml` (4 commits)

### Suspected contributing causes (not yet independently verified)
- Agents resuming work in a long-lived local checkout without fetching `origin/main` or checking open PRs (#96, #97, #98) first.
- Lack of explicit pre-implementation scope declarations across parallel Codex and Gemini sessions.
- Binary screenshot churn (`docs/design/evidence/*.png`) creating guaranteed non-mergeable conflicts across concurrent UI branches.

## 2. Existing Infrastructure Audit

Reused directly rather than recreated:
- **GitHub REST client:** `src/runtime/codeStudioGitHub.ts` (`githubClient`, `githubRepository`, `githubOriginLink`) — memory-only token handling, `api.github.com` isolation, explicit 401/403/429/409/422 error mapping.
- **Git & Publication:** `src/runtime/codeStudioGit.ts`, `src/runtime/codeStudioGitInspection.ts`, `src/runtime/codeStudioGitPublication.ts`, `api/git.ts`.
- **Home Navigation & Persistence:** `src/components/ProjectLibrary.tsx` (`#/home/<page>`), `src/runtime/projectLibraryModel.ts` (optimistic conflict-checked `reconcileLibraryState`).
- **MCP & Agent Security:** `mcp/registry.mjs`, `src/runtime/runiumMcpWorkspace.ts` (project-scoped credentials, redaction, `ConnectionMode`, independent revocation).
- **Dialogs & Feedback:** `src/components/Utilities/RuniumDialog.tsx`, `src/components/FeedbackDialog.tsx`.

**Not yet present on `origin/main`:** A universal command registry. Coordination commands are structured cleanly so they can register into one when it lands without creating a competing registry.

## 3. Acquisition Tournament

| Candidate | UX / Clarity | Licensing | Data Portability | Architectural Fit | Dependency Cost | Verdict |
|---|---|---|---|---|---|---|
| **GitHub Issues + PRs + Checks + Branches** | Familiar, direct link to code/CI | Native API | High (standard JSON/REST) | Reuses `codeStudioGitHub.ts` | Zero new deps | **Acquire as initial shared backend** |
| **GitHub Merge Queue** | Strong serialized integration | Native GitHub feature | Native | Requires GitHub Pro/Enterprise on supported repos | Zero | Prefer where repository plan enables it; otherwise serialized advisory queue |
| **Linear** | Best-in-class clarity & keyboard speed | Proprietary SaaS | API export | Requires external account & sync | High | Reference UX only |
| **Jira** | Heavy enterprise workflows | Proprietary SaaS | Exportable | Too heavy for solo/agent workflows | Very high | Defer |
| **Plane / OpenProject** | Capable OSS PM suites | AGPL / GPL | Self-hostable | Requires separate server/DB | Very high | Defer (violates browser-native boundary) |

## 4. Architecture Decision Record (ADR)

- **Placement:** Home navigation destination `#/home/development` ("Development"). This keeps the Studio toolbar clean and lets solo developers ignore coordination entirely, while giving teams and multi-agent operators one clear workspace.
- **Progressive Disclosure:**
  - *Basic view:* Overview counters, Kanban columns (Backlog / In Progress / Review / Done), task assignments, linked PRs.
  - *Advanced toggle:* Scope ownership, overlap warnings, branch freshness/divergence, CI checks, merge readiness, hotspot alerts.
- **Shared State & Concurrency Boundary:**
  - `CoordinationProvider` interface abstracts read/write operations.
  - **GitHub provider (`github`):** Read-only discovery of live PRs, issues, branches, and check states using `api.github.com`. Clearly labels that **task claiming via GitHub Issues/labels is advisory unless backed by a serialized coordinator** (no false claim of distributed atomic locks).
  - **Local provider (`local`):** Browser-local IndexedDB/localStorage mode for projects without GitHub, explicitly labeled **Local only (not shared across agents or devices)**.
  - **Optimistic concurrency:** Revision/timestamp checks prevent silent overwrites when updating local coordination records.
- **Security:**
  - Tokens remain in memory only (never stored in task descriptions, metadata, logs, or localStorage).
  - Issue descriptions, PR bodies, and comments are treated as untrusted data.
  - Coordination permissions remain separate from source editing, Git push, and native execution.

## 5. Strategic Primitives Acquired vs Deferred

| Primitive | Status in PR 1 |
|---|---|
| Task data model & lifecycle (`DevelopmentTask`) | Implemented |
| Actor model (Human / Codex / Claude / Gemini / Agent) | Implemented (with identity verification level) |
| Scope declaration & overlap detection (`detectScopeOverlaps`) | Implemented (exact file, directory prefix, shared contract, hotspot) |
| Shared architectural hotspot registry | Implemented (seeded from real `git log` evidence) |
| Branch freshness & divergence model | Implemented |
| Merge readiness & blocker classification | Implemented |
| `CoordinationProvider` boundary (GitHub read-only + Local) | Implemented |
| Deployment lifecycle tracking (`merged` vs `verified_in_production`) | Model implemented; live Vercel polling deferred |
| Atomic distributed task locks | Deferred (documented as advisory on GitHub) |
| MCP coordination tools (`claim_task`, `check_scope_overlap`, etc.) | Deferred to PR 5 |
| Serialized merge queue enforcement | Deferred to PR 6 |
| Milestones / sprints / roadmaps / orgs | Explicitly deferred |
