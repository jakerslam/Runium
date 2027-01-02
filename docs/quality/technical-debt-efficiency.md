# Technical debt and lightweight efficiency review

## Baseline and scope

Reviewed main at `af884745eb7c30530c80fb24d340ce61204956b7`. The worktree was isolated from existing local changes. This pass addresses demonstrated MCP search overhead, duplicate compiler and hashing logic, and unused workspace wiring. No dependencies or runtime services were added.

## Findings and decisions

| Location | Problem and impact | Evidence | Correction | Effort / risk / priority |
| --- | --- | --- | --- | --- |
| `runiumMcpWorkspace` search_files | Materialized matches across all files before cutting to 500, even for common queries. | Isolated comparison below; existing result limit did not limit work. | Stop after 500 matching lines, retaining project and line order. Search still uses the existing authorized file filter. | Small / low / immediate |
| `CodeStudioWorkspace` | Large shared integration surface makes changes difficult to review. | Existing size ratchet and shared persistence, revision and view bindings. | Keep established boundaries; extract only cohesive behavior when a concrete change warrants it. | Incremental / medium / deferred |
| Production dependency tree | Audit reports transitive advisories in markup processing and build dependencies. | See dependency review below. | Review upstream-compatible fixes and affected consumers separately. | Medium / compatibility risk / near-term |

## Cleanup completed

- Consolidated identical path normalization in the build planner and browser compiler.
- Reused the existing SHA-256 helper for snapshot content, legacy import markers, Vibe context revisions and cached build identities. Cached builds with an existing source identity now skip hashing the unused fallback.
- Removed five private, unreferenced functions from the workspace, Vibe and dockable workbench. TypeScript unused-symbol diagnostics and reference searches established that they had no callers.
- Removed 24 unused project-control properties and their workspace wiring. Removed unused history and share state and the associated timer. The existing history panel and clipboard status remain in use.
- Removed unused imports and an unused compiler destructuring binding in the affected modules.

The unused-symbol diagnostic was used for investigation only. It is not enabled as a new repository-wide gate. Some remaining diagnostics concern unrelated code and require individual review.

## Architecture review

Simple Dev and Pro Dev share the workspace and project state. Vibe Code and the floating assistant share conversation infrastructure. Visual Dev uses shared project persistence and revision-bound operations. MCP uses the same project and permission boundaries. This pass preserves these interfaces and the different interaction models. No competing orchestration or persistence layer was introduced.

## Search measurement

Run `node scripts/benchmark-mcp-source-search.mjs` with Node 24. The script compares the old loop and the actual new helper on tracked TypeScript and CSS source, asserts identical results, and alternates 12 timed runs per implementation. One local run over 590 files measured median 6.31 ms versus 1.16 ms for a common query with 500 results. An absent query measured 3.47 ms versus 3.19 ms. These timings cover the isolated search loop only. They exclude file loading, authorization, credential filtering and transport. No provider inference was used, so no token or cost savings are established.

## Dependencies

`pnpm audit --prod` reported 1 low, 13 moderate and 4 high advisories, with no critical advisories. High findings include domutils traversal and feed expansion and html-minifier-terser processing through MJML. Trace paths with `pnpm why domutils html-minifier-terser`. The audit does not establish exploitability in Runium. The existing engineering-health document records the domutils major-version compatibility concern. Keep markup processing bounded and isolated while assessing compatible upstream fixes. No dependency was removed based on absence of direct imports.

## Verification and remaining work

The frozen install, 755 unit tests, type check, production build, health checks and size ratchet passed locally. Two tests were skipped. The MCP regression covers ordering, the result cap and no-match behavior. The cleanup passed 28 Chromium checks covering cross-view continuity, Visual Dev, Vibe handoff, MCP and Simple Dev. The benchmark verifies output equivalence. Browser verification is recorded in the pull request. No inference or production performance claim is made.

A first run using another worktree's installed dependencies lacked js-yaml. A clean frozen install resolved that environment issue. Existing local changes were preserved. Follow-up work should assess the high advisories against actual input paths and test upstream-compatible patches. Continue feature development and address additional debt only when supported by evidence.
