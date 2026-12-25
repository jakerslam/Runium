# Development Coordination — Polish mission autopsy

**Date:** 2026-12-24  
**Base:** `origin/main` after conventional commits / `v0.1.1` release train  
**Mission:** Dogfood-grade polish for Kanban, overview, lifecycle, and coordination UX (not a Linear/Jira clone).

## 1. Implemented capabilities (UI + runtime)

| Area | Status | Notes |
|------|--------|--------|
| Home route `#/home/development` | Shipped | `ProjectLibrary` → `DevelopmentCoordination` |
| GitHub read-only snapshot | Shipped | Open issues + PRs, branches, checks, merge candidates via `GitHubCoordinationProvider` |
| Local IndexedDB tasks | Shipped | `LocalCoordinationProvider`, optimistic revision |
| Kanban columns | Shipped | Lifecycle mapped in `boardModel.ts` (PR 1 of polish splits **Blocked** from In progress) |
| Overview / Tasks / Branches / Queue / Overlaps tabs | Shipped | Overview is now an operational dashboard (not a duplicate board) |
| Scope overlap detection | Shipped | `detectScopeOverlaps` + hotspot seed |
| Merge readiness | Shipped | `evaluateMergeReadiness` on queue + overview |
| Task detail drawer | Partial | Status, assignee, branch, PR link, blockers, scope lists; description added in polish PR 1 |
| Advanced toggle | Shipped | Extra branch flags, overlap tab emphasis |
| ActorReference model | Shipped | Kinds + `verification` in model |
| MCP coordination tools | Shipped (local) | `coordination_*` tools in `mcp/coordinationRegistry.mjs` → `RuniumMcpWorkspace` + `invokeCoordinationTool` |

## 2. Backend-only or thin UI

- **`compareDeclaredVsObservedScope`** — not surfaced in UI.
- **`TaskBlocker` synthesis** — GitHub tasks get CI/conflict blockers on PRs; `scope_overlap` / `branch_behind` kinds are modeled but not always populated on GitHub sync.
- **Deployments** — in snapshot model; Vercel polling deferred.
- **Dependencies between tasks** — `dependencies[]` on model; minimal queue UI only.
- **MCP `claim_task` / `check_scope_overlap`** — implementable but unwired.
- **Agent identity** — GitHub assignee login → `inferActorKind`; shared GitHub credentials cannot distinguish agents without explicit claims.

## 3. Why blocked work appeared under In progress

`DevelopmentCoordination` previously grouped `blocked` with `claimed` / `in_progress` in the **In Progress** column (`statuses` array). GitHub also sets `status: "blocked"` from `blocked` labels. Polish PR 1 moves **`blocked` → dedicated column** while keeping the underlying `TaskStatus` enum unchanged.

Tasks with **unresolved `blockers[]` but non-blocked status** remain in their workflow column; cards show blocker chips; overview lists them under **Blocked work**.

## 4. Task lifecycle mapping (canonical)

| Column | `TaskStatus` values |
|--------|---------------------|
| Backlog | `backlog`, `ready`, `deferred` |
| In progress | `claimed`, `in_progress`, `reopened` |
| Blocked | `blocked` |
| Review | `review`, `ready_to_merge` |
| Done | `merged`, `verified_in_production`, `cancelled` |

## 5. Gaps vs mission (tracked for follow-up PRs)

1. **List view** — table density, sort/filter, shared selectors with board; persist view preference.
2. **Blocker taxonomy** — distinguish expected stacked-PR overlap vs independent conflicts in copy and severity.
3. **Agent attribution** — task claims + verified actor metadata; filter by agent.
4. **Merge queue** — stacked PR grouping, ahead/behind, test-deletion warnings.
5. **Filtering / search** — repository already persisted; status, CI, branch filters.
6. **Loading** — initial spinner added; skeleton / stale banner refinement.
7. **Design tokens** — polish PR 1 maps key surfaces to `--home-*`; light theme pass TBD.
8. **Component split** — extract queue, overlaps, drawer from `DevelopmentCoordination.tsx` (<2k LOC ratchet).
9. **Dogfood evidence** — browser screenshots under `docs/quality/evidence/development-coordination/` each polish cycle.
10. **Sidebar “Local Profile”** — no string in repo; truncation is generic `text-overflow` on sidebar labels — audit separately if reproduced on a specific build.

## 6. Coordination with in-flight PRs

- **#118** (`fix(home): align Development heading…`) — may touch Development shell copy; avoid conflicting heading/layout edits without rebase.

## 7. Polish cycle log

### Cycle 1 (this PR)

- Dedicated **Blocked** column; compact cards with PR/issue id + conventional prefix.
- **Overview** dashboard: blocked list, merge-ready PRs, overlap summaries.
- Clickable summary metrics; initial loading state.
- Unit tests for `taskPresentation`.

### Cycle 2

- List view + persisted Board/List toggle; shared filter bar (search, column, priority, contributor, blocker, merge readiness).
- Expanded task drawer (dependencies, scope drift, overlaps, merge readiness, verification hints).
- Merge queue ahead/behind on each row.

### Cycle 3 (partial)

- Overlap attention labels (expected dependency vs potential conflict); board flags for expected overlap.
- Merge queue draft badge.

### Cycle 3 (continued)

- **Merge queue stacks** when `baseBranch` matches another open PR `headBranch`.
- **MCP:** `coordination_*` tools registered and wired to local provider via paired workspace.
- **Dogfood e2e:** public `jakerslam/Runium` load + screenshot `coordination-github-1440.png`.
- Tab accent uses `--home-accent` (light/dark).

### Cycle 4

- **Dogfood discrepancies** doc (`dogfood-discrepancies.md`).
- **Identity:** assignee labels + verification filter; snapshot freshness + stale hint.
- **CI fix:** `coordination-refresh-race` + Tasks tab navigation; distinct `status` roles for notices vs freshness.

### Cycle 5 (mission completion pass)

- Local **drag-and-drop**; board **skeleton**; **sticky** column headers; semantic status CSS vars.
- **Metric / overview deep links** → filtered list (`lifecycle`, blocked).
- **`coordination_github_snapshot`** MCP tool; **`branch_behind`** blockers on GitHub PR sync.
- **Merge queue** test-deletion warnings; overlap **risk taxonomy**; extracted branches/overlaps panels.
- **`polish-cycle-log.md`** (formal A–C review table).

**Residual:** Trusted GitHub agent claims without local/MCP session; live deployment polling; split monolith further if LOC ratchet tightens.