# MCP development dogfood II

## Method

Codex ran with user configuration and rules disabled, read-only host sandbox, and only the Runium MCP server configured. Prompts prohibited shell and filesystem tools. Recorded JSON events showed no command execution or file-change tools outside MCP. The harness used host tooling to start the browser and companion, seed existing fixtures, export results through MCP, and capture sandboxed preview documents for visual inspection. These setup and inspection steps are external tooling. They were not performed by Codex inside Runium.

The [raw records and exported fixtures](../../benchmarks/mcp-tournament/results/) include tool names and agent summaries. Tool completion does not imply every operation succeeded. The claims below distinguish agent-reported checks from independently inspected evidence.

| Session | Completed MCP calls | Result |
| --- | ---: | --- |
| A | 24 | Daymark vanilla HTML/CSS/JS habit tracker with persistence, validation and tests. Agent reported 8 tests passed, clean build and checkpoint. Desktop preview visually inspected. |
| B | 87 | Strata React/TypeScript dashboard with shared state, task controls and responsive CSS. Agent reported 8 tests passed and clean build. Initial modules were at root and Tailwind used a CDN. Desktop preview visually inspected. |
| C | 28 | Multi-file Python tracer analysis using NumPy, pandas and Matplotlib. Agent reported 4 tests passed, eight output rows, plot rendering and cancellation/recovery. Python tool and cancellation calls are recorded. The plot was not independently visually inspected. |
| D | 12 | Small inventory comparison defect corrected and 3 tests reported passing. Preview was unrelated to the inventory logic. |
| E | 13 | Imported a disposable Runium source subset, fixed an Explorer path helper, added a standalone test and exported changed source through MCP. The full archive exceeded import limits. Agent reported the standalone test passed and hundreds of unrelated diagnostics. Full repository execution remains unverified. |
| F | 18 | Seeded Strata with a reversed priority sort. Codex corrected it, added a regression test and reported 9 tests and a clean build. |
| G | 44 | Attempted nested modules. Existing parent-directory requirement prevented the intended layout. Root modules and local CSS were used. |
| H | 42 | After the atomic parent-directory fix, Codex moved imports to nested source files and replaced the CDN with the project Tailwind browser package. Agent reported 8 tests and clean build. Two root deletion proposals remained pending approval. Desktop preview visually inspected. |

The A, B and H preview images were captured from the compiled sandbox document in an isolated browser at 1440×900. The harness uses browser tooling for screenshots. This is not an MCP screenshot capability. Mobile layout was not independently verified for these generated apps.

## Limits

Codex can complete substantial browser-compatible work through MCP. It cannot run a full Node installation, arbitrary shell commands or the full Runium build in this browser. Large repository import is bounded. The source subset omitted the full build environment. Browser package resolution and preview inspection remain partial. The new bounded preview inspector exposes only a short element summary to development sessions.

Claude Code's stdio MCP connection was previously verified. A new live invocation returned HTTP 401 for an expired OAuth token. Its status command reported logged in, which did not establish usable authentication. An owner sign-in is required before a meaningful Claude tool invocation can be confirmed.

## Reproduction

Start the development server on port 5213 after running the version and preparation scripts. Run `node scripts/dogfood-mcp-tournament.mjs` with `RUNIUM_DOGFOOD_TASKS` set to selected comma-separated sessions. It invokes real Codex and may consume model allowance. Use a distinct `RUNIUM_DOGFOOD_PORT` for concurrent runs. `RUNIUM_DOGFOOD_URL` selects the browser origin. For E, set `RUNIUM_DOGFOOD_ARCHIVE` to a trusted source ZIP within the import limits. F, G and H use the exported B fixture. `RUNIUM_DOGFOOD_VISUAL_ONLY=1` loads an existing exported fixture and captures a sandbox preview. Use disposable workspaces only.

## Installation and conversation feasibility

The current checkout and Node 24 installation work. A local esbuild prototype bundled the companion and its dependencies into a 1,388,190-byte ESM file. A standard SDK client listed 33 tools from the bundle. This is a prototype, not a published package. Registry lookups for `@runium/mcp`, `runium-mcp` and `@runium/local-mcp` returned 404. Availability does not establish namespace ownership. A scoped npm package with a signed release process, pinned Node engine, license notices and upgrade guidance is the lowest effort option. A standalone executable needs platform builds, signing and updates. No package or binary was published.

MCP supplies workspace tools. Agent conversation lifecycle, streaming and approvals belong to the client. The [Codex SDK](https://learn.chatgpt.com/docs/codex-sdk) supports local threads and the [app server](https://learn.chatgpt.com/docs/app-server) supports richer event and approval handling. The [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) runs the agent locally and supports sessions, streaming and permissions. [Anthropic's authentication guidance](https://code.claude.com/docs/en/legal-and-compliance) requires API or supported cloud credentials for products using Claude capabilities and restricts third-party subscription credential handling.

Keep the external agent UI as the current path. A future opt-in local adapter could expose explicit lifecycle and approval events to Vibe Code, with provider-specific authentication, billing disclosure and cancellation. It would require a new security design and owner approval. No conversation transport or hosted agent was implemented.
