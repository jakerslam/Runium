# Pro Dev power capability matrix

> This matrix records the Pro Dev campaign scope. Later integration and
> verification are summarized in the [formal closure](../quality/local-development-finalization-closure.md).

This campaign extends the existing Pro Dev workbench. The default layout and
project identity remain unchanged. Status refers to the browser workspace
unless a native runtime is explicitly mentioned.

| Capability | Status | Scope |
| --- | --- | --- |
| Task discovery | Complete and verified | Built-in diagnostics, build, preview, tests, project workflows and manifest scripts. Unsupported scripts explain why they cannot run. |
| Reusable tasks and pipelines | Complete and verified | Versioned project configuration, dependency ordering, cycle rejection and the existing workflow engine. Browser steps stop on failure. |
| Execution history | Complete and verified | Completed browser workflow results, durations and output are available during the current application session. Run again reuses the selected definition. Native process output stays in Native Runtime. |
| Launch configuration | Complete and verified | Reusable build, preview and status steps. Native dev/server scripts require the connected runtime and matching inspected script. Debugger launch and arbitrary arguments remain unsupported. |
| Execution profiles | Complete and verified | Named development, test, build, debug and benchmark labels on configured tasks. Labels do not change runtime permissions or enable a debugger. |
| Semantic navigation | Complete and verified | TypeScript language service references, rename, implementation and incoming/outgoing calls for available virtual source. Editor context actions expose the new queries. |
| Multi-file rename | Complete and verified | TypeScript rename locations feed the existing review/apply flow. Review affected files and preserve a recovery checkpoint. External packages are outside the workspace. |
| Architecture inspection | Complete and verified | Source imports, exports, literal dynamic imports and require calls, reverse edges and cycles involving the selected file. Navigate to source. |
| Architecture diagnostics | Partial | Unresolved and dynamic edges are labeled. No inferred runtime call graph or automatic architecture rules. Analysis is bounded to 3,000 sources and 30,000 edges. |
| Git hunk staging | Complete and verified | Select text changes for tracked files in the browser Git index; stage and unstage without changing the editor. Large diffs and binary files require whole-file operations. |
| Git history and merge | Complete and verified | Existing branch, commit, diff, file history and text three-way merge review remain available. Conflicts involving binary files or deletion require external resolution. |
| Worktrees, stash, cherry-pick, blame | Unsupported by this runtime | Browser Git does not expose these operations in the workbench. Use an authorized external Git workspace when needed. |
| Local file history | Complete and verified | Inspect saved workspace snapshots for the selected file, compare and restore with a recovery checkpoint and stale-content guard. Snapshot retention applies. |
| Monorepo | Partial | Discover nested manifests and scope browser tests and builds to package paths. Native package working directories and independent package build configurations are unsupported. |
| Multiple roots | Deferred by architecture | A project has one file namespace and identity. Independent filesystem roots and cross-root writes need a separate workspace model and authorization design. |
| Commands and automation | Complete and verified | Searchable workbench commands and project-local task/workflow configuration. No arbitrary shell execution through browser tasks. |
| Snippets and templates | Existing capability | Existing editor snippets and project templates remain the supported entry points. No new extension marketplace. |
| Agent access | Complete and verified | Authorized MCP task discovery, browser task execution and source architecture inspection reuse the same project operations. Native commands are never exposed through these additions. |
| Build and dependency inspection | Partial | Existing build output, diagnostics and dependency tools remain available. Source graph is not a lockfile or vulnerability scanner. |
| Profiling | Partial | Measured task discovery and bounded source indexing/inspection below. No CPU or memory profiler is provided. |
| Extensibility | Complete and verified | Existing language worker, workflow host and runtime controller are reused. No third-party code loading or duplicate execution engine. |
| Portability | Partial | Browser tasks operate on the project filesystem. Native scripts require a connected, authorized runtime. Full shell behavior and OS-specific tooling are external. |

## Task execution and launch

The task selector is available in Development workflows and the command palette.
Discovery reads project manifests and configuration without executing scripts.
Browser tasks compile into the existing workflow engine. Native build, test,
dev and server actions are offered only when the connected runtime reports the
same root script. Review the command and permission before running. Stop a
running native server in Native Runtime.

Example `runium.tasks.json`

```json
{
  "version": 1,
  "tasks": {
    "Check": {
      "profile": "test",
      "workflow": { "steps": [{ "type": "diagnostics" }] }
    },
    "Validate": {
      "dependsOn": ["Check"],
      "workflow": { "steps": [{ "type": "build" }, { "type": "test" }] }
    },
    "Preview": {
      "profile": "development",
      "workflow": { "steps": [{ "type": "build" }, { "type": "preview" }, { "type": "preview-status" }] }
    }
  }
}
```

Dependencies are ordered once and validated before execution. Each workflow
accepts bounded, typed steps. Task configurations cannot supply shell commands.
Native package scripts are displayed even when execution is unavailable.

## Architecture and recovery

The TypeScript worker resolves source relationships using the virtual project
and its configured aliases. A bounded graph reports literal relationships and
cycles reachable from the selected file. Nonliteral imports remain dynamic.
The worker does not fetch packages or inspect the host filesystem. Git hunk
operations validate the index and working content before updating the index.
File history uses existing workspace snapshots and checks for intervening edits
before restoring a single file. Merge review requires clean working state and
explicit text resolutions.

## Extension boundaries

Language queries live in the TypeScript service and worker client. Workflow
steps use the typed workflow host. Native execution stays behind the existing
runtime controller and permissions. Panels use the existing workbench panel
registry. New providers must preserve project identity, cancellation and review
boundaries. Full VS Code extension compatibility and unrestricted native
execution are outside this campaign.

## Verification and limits

The opt-in repository inspection test reads tracked source only. Set
`RUNIUM_POWER_DOGFOOD=1` and `RUNIUM_DOGFOOD_ROOT` to a directory containing
Runium, Lyceum, NamespaceAnalyzer and psych map, then run
`vitest run src/runtime/studioPowerDogfood.test.ts`. Optionally set
`RUNIUM_DOGFOOD_RUNIUM_ROOT` and `RUNIUM_DOGFOOD_REPORT` to select a
Runium worktree and write measurements. This is bounded source analysis, not
proof of full native execution or live agent connectivity.

### Local repository measurements

One loaded development machine run inspected 575 Runium files and 982 Lyceum
files. Task discovery took 32 ms and 3 ms respectively. NamespaceAnalyzer
and psych map each rounded to 0 ms for 34 and 43 files. Lyceum exposed eight
package manifests. A 250-source Runium sample took 1 ms to update the language
service and 2,340 ms to inspect the selected graph. The selected workflow
module had six dependencies and five dependents in that sample. These are
single-run observations while other validation was running, not latency
guarantees. The graph runs in the language worker in the application.

Workspace replacement still requires independent roots, full native package
working directories, broader Git operations, and runtime-specific debugging
and profiling. Live provider agent execution requires an authorized connection
and is not established by deterministic tests.
