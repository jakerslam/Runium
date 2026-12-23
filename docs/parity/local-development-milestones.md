# Local development parity and native feasibility

Initial baseline `a5d7518` on main. The branch was subsequently reconciled with main at `8ba4cf2`, including PR #64 native local AI and PR #65 Studio navigation. Native AI remains separate from native development execution. This assessment supersedes the older claim that no named workflows exist. It does not claim full CodePen or Replit parity.

## References and method

Reviewed [CodePen Blocks](https://blog.codepen.io/docs/pens/blocks/), [builds](https://blog.codepen.io/docs/pens/builds/), [packages](https://blog.codepen.io/docs/pens/packages/), [settings](https://blog.codepen.io/docs/pens/settings/), [Replit editor](https://docs.replit.com/learn/projects-and-artifacts/project-editor) and [workflows](https://docs.replit.com/features/workspace-tools/workflows). Authenticated competitor workspaces were unavailable. Comparisons use public documentation and Runium source and browser tests. No competitor task-time measurements are claimed.

## Capability matrix

Classes are browser equivalent, native equivalent, advantage, partial, browser gap, native gap, unjustified, hosted, and unverified. Equivalence refers to the stated task only. Complexity and maintenance are qualitative estimates.

| Workflow and competitor behavior | Runium behavior and evidence | Class and remaining approach | Complexity, maintenance, security and value |
| --- | --- | --- | --- |
| Responsive pages and interactive components, CodePen file editor and preview | HTML/CSS/JS editing, live preview and console in `CodeStudioPlayground`, `codePlaygroundCompiler`; `workspace.spec.ts`, `standalone-live-preview.spec.ts` | Browser equivalent for local editing | Low, low, opaque preview isolation, high value |
| Multi-page sites and embeds | Static paths, portable snapshots and embeds in `playgroundExport`, `codeStudioShare`; `standalone-live-preview.spec.ts` and existing embed tests | Partial, hosted live URLs differ | Medium, medium, sanitize archives and untrusted preview, high value |
| Processors and output inspection | Extension-based processing, declarative settings, traces and source maps in `playgroundPipeline`, `CodeStudioCompiledSource`; compiler and Tailwind acceptance tests | Partial, executable plugins and full framework builds need native execution | High for broad coverage, high, executable config is code, medium value |
| Package imports and version selection | Browser ESM resolution, lock metadata and search in `codeStudioBrowserPackages`, `codeStudioDependencies`; corresponding unit tests | Partial, flat graph cannot reproduce npm trees or native addons | High, high, CDN privacy and availability, high value |
| React and TypeScript | Browser bundling, TypeScript service, completions, references, rename and fixes in `codeStudioTypeScriptService`; service and editor tests | Browser equivalent for supported client builds, partial for framework servers | Medium, medium, bounded virtual files, high value |
| Reusable snippets | `runium.snippets.json` now supports language-scoped prefixes and numbered tab stops, editable through Project Snippets in command palette; `project-snippets.spec.ts` and `studioSnippets.test.ts` | Browser gap closed for project files, global libraries and full VS Code snippet syntax remain partial | Low, low, JSON only with size limits, medium value |
| Python | Browser Python kernel, tests and diagnostics in `codeStudioPython`, `python-runtime.spec.ts` | Partial, native wheels and OS access require native runtime | High for native, high, executing packages is code execution, high value |
| Named tasks and tests | Existing `StudioWorkflowsDialog`, `codeStudioWorkflows` and MCP workflow tools use bounded browser operations | Partial, no arbitrary shell commands | Medium, medium, explicit operation grants, high value |
| Git and repository import | Browser Git, GitHub transport, safe source import and ZIP recovery in `codeStudioGit`, `codeStudioProjectImports` | Partial, no general host Git or large dependency trees | Medium, medium, token and archive controls, high value |
| Backend, database and environment | Browser preview has no general server or database process | Native gap, use installed tools after trust approval | High, high, host programs can access user data, high value |
| Offline editing | Real Chromium network-off test `browser-offline.spec.ts` edits and previews loaded HTML | Partial, cold reload and uncached packages require network | Medium for versioned shell cache, high maintenance, stale asset risks, medium value |
| AI and external agents | Vibe provider connections and paired MCP with project-scoped approvals in `local-mcp-security.md` | Partial, external agent conversations stay in their client | Medium, medium, credentials and prompts untrusted, high value |
| Publishing and collaboration | ZIP and user-owned GitHub Pages, local library and snapshots | Hosted collaboration, managed databases and public deployment are hosted services | High, high, identity and data retention obligations, variable value |

## Browser workflow evidence

The new graphical snippet replay creates a project file, inserts a completion and types into its selected placeholder. The offline replay disables browser networking after the application and preview load, edits HTML, and observes the updated preview. It does not establish offline startup, package fetching, Python initialization or remote Git. See [snippet screenshot](../quality/evidence/local-parity/snippet-completion.png).

A single local Chromium run of the counter compiler measured 356 ms cold and 2 ms warm with a dependency-graph cache hit. This includes browser execution and is not a cross-platform benchmark. [Raw sample](../quality/evidence/local-parity/browser-build.json). Existing compiler tests cover inline transforms, source maps, dependency invalidation and failure recovery. Browser-native package locks and TypeScript configuration remain declarative. No executable project configuration is loaded.

## Native architecture tournament

| Candidate | Outcome | Cost and security |
| --- | --- | --- |
| Existing browser only | Keep as default | Lowest friction, bounded browser capabilities |
| Installed host tools via companion | Preferred for opt-in development | Uses installed Node, Python and Git. Host code can access the user's files and network. Requires explicit project and operation trust |
| Installed containers | Defer until host workflow proves useful | Better process separation with configured mounts and network policy. Docker access itself is powerful. Installation and image management add friction |
| Browser Node | Defer | [WebContainers](https://webcontainers.io/guides/introduction) provides Node-like browser execution. [Browser requirements](https://developer.stackblitz.com/platform/webcontainers/browser-support) and [commercial licensing](https://webcontainers.io/enterprise) require evaluation and owner approval |
| Existing protocols | Reuse where applicable | MCP provides scoped tool calls, not a host process sandbox. Language servers and debug protocols can be evaluated separately |

## Workspace contract and trust

Propose explicit materialization of a browser project into a companion-managed directory. The browser remains authoritative until the user approves materialization. Store a per-file baseline hash and project identity. On return, compare browser, baseline and disk revisions; present conflicting edits for review. Never overwrite either copy on a conflict. Preserve binary data and recovery snapshots. User-selected folders remain a separate explicit grant.

A local-only read-only prototype was exercised with canonical paths, symlink rejection, bounded file hashes and revision conflict checks. Fixed version probes found Node 24.22.1, npm 11.19.1, pnpm 11.25.0, Python 3.13.1, Git 2.47.1 and Docker 29.3.0 on macOS arm64. This is one machine. The prototype is kept on a local branch pending the security gate. No browser endpoint, project command execution, installation or native preview was released.

Path checks constrain API operations only. Filesystem races can invalidate checks and symlink handling differs by OS. A production writer needs stronger descriptor-relative operations or a platform-specific equivalent. A host process can access everything the OS user can access regardless of its working directory. Containers need separate mount, privilege and network policies.

### Required release gate

Before enabling native execution, review malicious dependencies and lifecycle scripts, executable configuration, environment inheritance, symlinks and races, cross-project access, origin/Host and DNS rebinding, token theft and expiry, cancellation and process trees, network binding and resource exhaustion. Keep AI, MCP read/review, and human native execution grants independent. Restrict operations to approved commands and exact project revisions. Default installs to scripts disabled. Require explicit approval for scripts and execution. No automatic launch on import. Reject unauthorized origins and revoke sessions. Test actual process cleanup and port conflicts. Obtain a specific owner approval of the threat model and implementation before publishing native execution.

## Answers

1. Practical CodePen authoring gaps remain in executable processor configuration, broader package compatibility, offline startup and hosted services.
2. Installed Node, Python, Git, package managers, databases and test runners can run locally with explicit authorization.
3. Reuse the existing companion transport with a separate human native-development grant and a materialized workspace contract.
4. A complete native full-stack workflow through Runium is not implemented or verified yet.
5. General native servers, full npm installs, native debugging and arbitrary shell operations still require external tools.
6. Managed deployment, shared identities, cross-device synchronization and hosted databases require additional infrastructure or user-owned services.
7. Defer containers, general terminal access, extension hosts and additional languages until the Node workflow and trust model pass their gates.

## Next milestone

After owner security approval, implement and test the Node materialization and process lifecycle in a separate review. Then demonstrate a real full-stack app with a health endpoint, frontend requests, database, environment variables and tests. Verify preview connectivity on actual production origins and each supported OS. Do not claim those results from browser-only tests.
