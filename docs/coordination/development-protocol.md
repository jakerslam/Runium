# Runium Repository Development Protocol (Humans & Agents)

This protocol applies to Codex, Gemini, Claude Code, and human contributors working on Runium in parallel.

## Before starting a task
1. **Fetch current `main`:** `git fetch origin main`. Never start new work from an outdated feature branch.
2. **Use an isolated branch/worktree:** Create a dedicated branch from `origin/main` (e.g., `git worktree add ../runium-task-<id> -b feat/<short-name> origin/main`). Do not share one dirty working directory across parallel agents.
3. **Check open PRs & Development Coordination:** Inspect open PRs and active tasks in **Runium → Home → Development** (`#/home/development`) before touching shared hotspots (`CodeStudioWorkspace.tsx`, `ProjectLibrary.tsx`, `e2e/project-lifecycle.spec.ts`).
4. **Keep scope narrow:** Declare expected files and excluded areas. Do not bundle unrelated refactors, routing changes, or binary screenshot updates into a focused fix.

## During implementation
5. **Preserve newer work:** Never clobber or revert changes already merged to `main`.
6. **Check for scope overlap:** If you must expand into a file touched by another open PR, note the overlap before continuing.
7. **Preserve tests:** Never silently delete or skip tests to pass CI. Report intentional test consolidations explicitly.

## Verification & integration
8. **Run verification locally:** Run `corepack pnpm test` and `corepack pnpm build` (plus targeted Playwright specs for UI changes).
9. **Check CI before merging:** A local green build is not merge readiness. Confirm GitHub Actions status checks pass on the PR head commit.
10. **Recover divergent branches safely:** Preserve the original branch, fetch `origin/main`, identify uniquely needed commits, create a fresh recovery branch from `origin/main`, and cherry-pick/port only the missing fixes. Avoid destructive resets or force pushes on shared branches.
11. **Distinguish merged from deployed:** A merged PR is not verified production. Confirm the deployment target build status and smoke-test the affected route.
12. **Report blockers explicitly:** Do not claim completion when CI fails, merge conflicts exist, or deployment is unverified.

## Fallback for agents without MCP connectivity
Use `gh pr list --state open`, `git fetch origin main`, and `git log --oneline origin/main..HEAD` as the authoritative preflight check before opening or updating a PR.
