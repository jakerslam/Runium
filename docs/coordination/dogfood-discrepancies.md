# Development Coordination — GitHub dogfood discrepancies

**Repository:** `jakerslam/Runium`  
**Date:** 2026-12-24 (MT)  
**Runium build:** PR [#120](https://github.com/jakerslam/Runium/pull/120) branch `cursor/dev-coordination-polish-9f2c`

## Method

1. Open **Home → Development** in GitHub mode with repository `jakerslam/Runium` (no token).
2. Compare board/list/queue against [github.com/jakerslam/Runium/pulls](https://github.com/jakerslam/Runium/pulls) and open PR checks.
3. Automated coverage: `e2e/development-coordination-github.spec.ts` loads the snapshot and saves `docs/quality/evidence/development-coordination/coordination-github-1440.png`.

## Expected limitations (by design)

| Topic | Runium behavior | GitHub ground truth |
|--------|-----------------|---------------------|
| Task writes | Read-only for GitHub tasks | Issues/PR labels editable on GitHub |
| Agent identity | `inferActorKind(login)` on assignee; MCP claims use **local** provider only | Single GitHub login for humans + agents |
| Open PR sample | Up to 25 issues + PRs per fetch | Full backlog on GitHub |
| Merge queue order | Serialized advisory list (stacks inferred from branch base/head) | GitHub merge queue / merge commit policy not enforced |
| Deployments | Stub / partial polling | Vercel/GitHub Deployments may differ |
| Scope overlap | Declared + observed file lists when PR files fetched | Does not replace GitHub conflict detection |

## Observed checks (2026-12-24)

| Check | Result |
|-------|--------|
| Public snapshot loads without token | Pass (e2e) |
| Open PRs appear on board/queue when GitHub lists them open | Pass on manual spot-check during PR #120 work |
| PR mergeability / CI | Matches GitHub when `mergeable` and check-run endpoints succeed; shows **unknown** when GitHub returns null (refresh advisory) |
| Blocked column | Tasks with `blocked` label or synthesized blockers; tasks with only unresolved `blockers[]` stay in workflow column with chips |
| Stacked PR grouping | Correct when child PR `baseBranch` equals parent `headBranch`; stacks not on GitHub metadata alone |

## Discrepancies to watch

1. **Shared credentials:** Multiple agents using one GitHub user appear as one assignee until a **local claim** or verified provider session is used (MCP `coordination_claim_task` on local tasks only).
2. **Rate limits / 403:** Unauthenticated API may truncate or fail; UI should surface `snapshot.error` / connection errors (not silent empty boards).
3. **Behind main:** `branch_behind` blocker kind exists in the model but is not always synthesized on GitHub sync — queue row shows `behindBy` when present on `MergeCandidate`.
4. **“Local Profile” sidebar label:** Not present in this repository; if seen in product, likely another shell build or truncated **Settings / workspace** copy — Home sidebar uses `text-overflow: ellipsis` on nav labels when collapsed.

## Regression harness

- `e2e/development-coordination.spec.ts` — local board, list toggle, overlaps
- `e2e/coordination-refresh-race.spec.ts` — late GitHub refresh must not wipe local tasks
- `e2e/development-coordination-github.spec.ts` — public GitHub load

Re-run after coordination provider changes and attach updated PNGs under `docs/quality/evidence/development-coordination/`.