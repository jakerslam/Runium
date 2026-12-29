# Runium

By Protheus Labs

Runium is a browser development workspace for building, previewing and sharing projects. The project home opens at the site root. Simple Dev, Pro Dev and Vibe Code work with the same local project files.

[Open Runium](https://runium.vercel.app/) · [Open Studio](https://runium.vercel.app/workspace) · [Source and releases](https://github.com/jakerslam/Runium) · [Report an issue](https://github.com/jakerslam/Runium/issues/new/choose)

## Getting started

Create a project from Home, choose a template, or import a folder, ZIP or GitHub repository. The Library supports folders, favorites, project details, exports and trash. Open a project to enter Studio.

- **Simple Dev** provides configurable source panels, a FileView and a live preview.
- **Pro Dev** provides a workbench with Explorer, editor groups, search, diagnostics, terminal, Git and other panels.
- **Vibe Code** provides project context, conversation and review of proposed file changes. Connect a model in AI Connections to use an available provider.

Edits save automatically in the current browser. Use the Library or Project Options to export a project or back up the workspace before moving devices or clearing browser data. Browser storage can be evicted.

## Local development

Use Node.js 24 and pnpm 10. From the repository root:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open the Vite URL printed in the terminal. The development and build scripts prepare the TypeScript library assets under `public/code-studio`.

| Command | Purpose |
| --- | --- |
| `corepack pnpm typecheck` | TypeScript checks |
| `corepack pnpm test` | Unit tests |
| `corepack pnpm exec playwright install chromium` | Install the browser for acceptance tests |
| `corepack pnpm test:browser` | Playwright acceptance suite |
| `corepack pnpm build` | Typecheck and build for production |
| `corepack pnpm preview` | Serve the built client locally |

## Connections and execution

AI Connections supports API key providers, a separately paired local Ollama bridge, and external agents through the local MCP companion. Agent access is scoped to the project and the permissions granted in the browser. See [local MCP setup](docs/architecture/local-mcp.md) and [local AI setup](docs/native-local-ai/README.md).

The connection menu includes setup guidance for Codex, Claude Code, Cursor, Antigravity and other MCP clients. Start the local companion from the repository with `node mcp/companion.mjs serve`, then run `node mcp/companion.mjs pair` in another terminal to obtain a pairing code.

Experimental [Code Mode](docs/architecture/code-mode-integration.md) can compose read-only project tools after explicit opt-in. It cannot approve changes or run native commands. Ordinary tools remain available by default.

Browser compilation supports multiple languages and processors, including TypeScript, React, Vue, Svelte, Sass and Tailwind. Compatible packages can resolve through browser ESM services. Browser execution does not provide a general Node.js process or arbitrary package installation. Python support uses a browser runtime with package limitations.

The [experimental native runtime](docs/native-runtime/architecture.md) is a separately authorized local companion. Hosted activation is disabled. Native commands run with the local user's OS permissions and require explicit approval.

## Storage, Git and hosting

- Projects live in browser storage. Keep portable backups of important work.
- GitHub import and Git operations have size limits. Private repositories require an appropriately scoped token. The Git gateway limits each request and response to 4 MiB.
- GitHub Pages publishing uses the user's authorized repository. Runium itself does not provide project hosting.
- Preview code runs in a sandboxed browser frame. A synchronous loop can still block the preview process.
- Vercel hosting uses the Vite build and the serverless routes in `api/`. Static hosts need an application fallback for Studio routes and cannot provide those server routes by themselves.

See [GitHub workflow](docs/github-workflow.md), [Vercel hosting](docs/vercel-hosting.md), [browser and native boundaries](docs/parity/browser-native-ceiling.md), and [Python support](docs/parity/python-runtime.md).

## Further reading

- [User guide](docs/user-guide.md)
- [Studio shell](docs/studio-shell/README.md) and [project Library](docs/project-home/README.md)
- [Development providers](docs/architecture/development-providers.md) and [native runtime recovery](docs/native-runtime/recovery.md)
- [Parity and support matrix](docs/parity/codepen-2.md) and [local parity assessment](docs/parity/local-parity-closure-report.md)
- [Product quality register](docs/quality/product-maturity-register.md) and [developer case study](docs/case-study.md)
- [Version and release workflow](.github/workflows/version.yml)

## Project history

Runium was extracted from Lycium Code Studio. Some storage keys and the `window.lyciumCodeStudio` interface retain their original names for compatibility. Existing source attribution and vendored interpreter notices are in `src/runtime/vendor`.

Contributors use Conventional Commits. The [release workflow](.github/workflows/version.yml) manages version tags and GitHub release archives. A release tag alone does not confirm a Vercel deployment.
