# Local MCP and AI Connections

## Start

Install Node 24 and pnpm 10, clone Runium, and run `pnpm install --frozen-lockfile`. From the repository root start the companion in a terminal:

```sh
node mcp/companion.mjs serve
```

In another terminal run:

```sh
node mcp/companion.mjs pair
```

Open the project in Runium, choose Project → AI Connections → Connect an external agent, enter the port and pairing code, select permissions, and authorize. The browser may ask for loopback network permission. The code expires after ten minutes. Keep the companion and paired tab open. Model connections remain available through Vibe Code.

## Configure clients

Use the absolute path to the checked-out companion script. These commands work in a shell with Node on PATH. On Windows use the absolute Windows path and `node.exe` if needed.

```sh
codex mcp add runium -- node /absolute/path/to/Runium/mcp/companion.mjs stdio
codex mcp list
```

Codex may request approval for tool calls. For a trusted, explicitly paired session, configure `mcp_servers.runium.default_tools_approval_mode = "approve"` in Codex configuration if desired. Runium still enforces the browser grant. Configure `RUNIUM_MCP_PORT` in the client server environment if using a nondefault port.

```sh
claude mcp add --transport stdio runium -- node /absolute/path/to/Runium/mcp/companion.mjs stdio
claude mcp list
```

Use `/mcp` in Claude Code to inspect status. Other MCP clients can launch the same stdio command. Client approval policies remain in effect. Agent conversations stay in the agent's own interface.

## Permissions and tools

Read only allows workspace information, safe file listings and reads, literal search, runtime capabilities, diagnostics, preview status, test discovery, and checkpoint listings.

Review changes adds proposals and checkpoints. Each source proposal must be approved in AI Connections before the agent applies it. Workspace editing permits revision-checked application without per-proposal approval. Development session also permits browser builds and test execution, which can load project dependencies. Checkpoint restoration always requires an explicit browser approval. Changes and restores create a recovery checkpoint first.

Tools are listed by the MCP server. Source paths must be project-relative. Protected paths, binary content, and files matching credential heuristics are excluded. Heuristics cannot identify every secret. Review project content before granting access. No host shell, arbitrary filesystem access, remote Git operations, or direct agent chat is exposed.

## Lifecycle and troubleshooting

Disconnect in AI Connections to revoke the browser session. Project switching and tab closure end access. After a browser refresh, run the pair command again once the old connection is inactive. Stop the companion with Ctrl+C. If a process crashes, verify it has stopped before removing the stale `~/.runium-mcp/session.json` file. The file contains local session credentials. Keep it private and never commit or share it.

If connection fails, check that the port matches, the companion is running, and the browser permits loopback access. HTTPS browser policies differ. Chrome can require a local network permission. Browser restrictions may block connections even when the companion is healthy. Other origins require an explicit comma-separated `RUNIUM_MCP_ORIGINS` allowlist when starting the companion. Only add origins you trust. The default list covers Runium Vercel, GitHub Pages, and local ports 5173 and 5174.

Remove the client configuration with `codex mcp remove runium` or `claude mcp remove runium`. Stop the process and remove the local session directory if no longer needed. The repository installation can then be removed normally. No npm package has been published.

## Verification

With the development server running on port 5173, run `node scripts/verify-local-mcp.mjs`. It launches a temporary companion and isolated browser, checks MCP discovery, pairing, read access, proposal approval, mutation, path rejection, permission denial, revocation, build, test execution and checkpoints. Set `RUNIUM_TEST_URL` to use another permitted local origin. Optional `RUNIUM_CODEX_CHECK=1` and `RUNIUM_CLAUDE_CHECK=1` invoke the installed clients and may consume their normal model allowance. Install Playwright Chromium first with `pnpm exec playwright install chromium`.

To verify the public HTTPS release, set `RUNIUM_TEST_URL=https://jakerslam.github.io/Runium/` and `RUNIUM_ALLOW_LOOPBACK=1`. The latter grants the isolated test browser local network access for that origin. In a normal browser, the user must allow the site's local network permission when prompted or in site settings.

Official references include [MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [Codex MCP](https://developers.openai.com/codex/mcp/), [Claude Code MCP](https://code.claude.com/docs/en/mcp), and [Chrome local network access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access).

Development sessions also expose preview start/stop, recent console output, and Python execution. Active execution IDs appear in workspace status and can be passed to `cancel_execution`. Cancellation is cooperative and compiler work may take time to settle. Git inspection is local and read-only. Git writes and remote operations are intentionally unavailable.

Some clients need a longer tool timeout for Python startup and builds. Configure their MCP timeout to at least 150 seconds when using these tools.

Development sessions can use `inspect_preview` with an optional CSS selector to read a bounded summary of an element in the paired project's running sandbox. The response includes tag, short text, child tags and numeric bounds. It omits attributes and input values. Preview status includes the viewport and a route without query or fragment. This does not grant browser interaction or screenshots. The preview may need time to start before inspection succeeds.

File proposals can include new nested paths. Applying the proposal creates missing parent directories in the same workspace update. Existing file conflicts and protected paths remain rejected.

`export_files` returns a ZIP of only the requested safe source files (up to 20 files and 128 KiB of UTF-8 source). It reads only selected unopened bodies when the current workspace supports targeted loading; the editor's other files remain lazy. The response includes `files` (path, byte size, SHA-256), `archiveSha256`, and the original `sourceScope` when the project was imported with one. The scope describes the upstream snapshot, not proof of ownership, a complete repository revision, or authorization to push. Verify the archived bytes and upstream base before integrating. A concurrent workspace change or revoked permission rejects the whole export. No ZIP is returned on rejected paths, protected content or oversized source.
