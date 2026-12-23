# Replit browser-native parity assessment

For the current milestone assessment and native security gate, see [Local development milestones](local-development-milestones.md).

Reviewed 22 December 2026 against the [Project Editor](https://docs.replit.com/learn/projects-and-artifacts/project-editor), [Editor & Tools](https://docs.replit.com/features/editor/editor-and-tools), [Workflows](https://docs.replit.com/features/workspace-tools/workflows), [Shell](https://docs.repl.it/features/workspace-tools/shell), [Preview](https://docs.replit.com/features/editor/preview), [Git](https://docs.replit.com/features/workspace-tools/git-interface), and [Publishing](https://docs.replit.com/learn/projects-and-artifacts/replit-deployments). This is a documentation comparison and Runium browser dogfood assessment. Authenticated Replit hands-on testing was unavailable.

| Area | Runium assessment | Boundary |
| --- | --- | --- |
| Workspace organization | Equivalent local implementation | Project library and three development views |
| Editor tabs and groups | Partial | Dockable tabs and groups in Advanced Dev, local layouts |
| Developer intelligence | Partial | Language services, diagnostics, deterministic formatting; no full project language server |
| Packages | Partial | Browser ESM resolution and manifests, no general npm install lifecycle |
| Runtime | Partial | Browser compilers and Python kernel; no general Node process or native addons |
| Configurable tasks | Partial | Named browser-safe workflows already reuse builds and tests; native shell commands remain unavailable |
| Testing | Partial | Supported browser test runner and Python tests, limited Node compatibility |
| Debugging | Partial | Console, diagnostics, preview inspection and bounded debugging |
| Git | Partial | Browser-local Git and GitHub workflows; no unrestricted shell |
| Terminal | Partial | Local command interface for supported operations |
| Preview | Partial | Sandboxed preview, navigation and console, no general network server |
| Persistence | Partial | Browser storage and backups, origin and quota dependent |
| AI development | Partial | Vibe Code provider keys and local MCP with explicit pairing |
| Agent connectivity | Partial | External local MCP clients, no hosted agents or embedded conversation transport |
| Import and export | Partial | ZIP limits and safe filtering constrain large repositories |
| Publishing | Partial | User-owned static publishing and source export, no managed backend deployment |
| Hosted compute, collaboration and secrets | Infrastructure-dependent | Outside the local-first scope |
| Full shell and container parity | Economically unjustified | Browser sandbox and native dependency limits remain |

## Browser Node recommendation

[WebContainers](https://webcontainers.io/guides/introduction) provides a browser Node runtime and package workflows. Its [commercial terms](https://webcontainers.io/enterprise) require licensing for production commercial usage. [Browser support](https://webcontainers.io/guides/browser-support) depends on isolation and browser policies. Native addons and OS-specific packages remain a compatibility risk. Exact commercial pricing requires a vendor quote.

Do not adopt without owner approval and a scoped prototype measuring cold boot, memory, npm compatibility, preview embedding and Safari/Firefox behavior. Cross-origin isolation would affect existing third-party assets and integrations. A replacement runtime adds security and maintenance work. Prioritize demonstrated browser-safe improvements first.
