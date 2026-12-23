# AI Connections redesign

## Reference review

The reference review used published setup guides. It did not use paid accounts or claim hands-on testing of the other products.

| Reference | Pattern used for comparison |
| --- | --- |
| [Codex](https://developers.openai.com/resources/docs-mcp) | A named server, a copyable CLI command and a list command for verification. |
| [Claude Code](https://code.claude.com/docs/en/mcp) | Explicit transport and client configuration, with status available through MCP. |
| [Cursor](https://cursor.com/guides/coding-agent-mcp) | Local command configuration and project versus user scope. |
| [VS Code](https://code.visualstudio.com/docs/copilot/customization/mcp-servers) | A named server list and explicit trust before starting a server. |
| [GitHub](https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/extend-copilot-chat-with-mcp) | Discoverable setup and a separate verification step. |
| [Linear](https://linear.app/docs/mcp) | Explain access and authentication before connecting. |
| [Replit](https://docs.replit.com/features/mcp/overview) | Recognizable integrations with connection and authentication steps. |

## Design tournament

Two variants were rendered against the same local app at 1440 × 900. [Segmented methods and agent cards](evidence/ai-connections/candidate-segments.png) won over the [vertical list](evidence/ai-connections/candidate-list.png). The list made labels easy to scan but pushed authorization farther down the panel. The segmented layout kept both methods and all three clients visible at once. Both retained the same explicit authorization and status language. The list was a CSS prototype of the rendered dialog, not a shipped alternate interface.

The selected dialog uses a scrollable center and a visible action footer. It shares the existing provider state with Vibe Code and keeps the paired workspace session alive across development views. The companion is contacted only after an explicit pairing action. A client name appears only after the companion reports a client tool invocation. Until then the state is Workspace paired.

## Evidence

[Original dialog](evidence/ai-connections-before.png) · [Provider setup](evidence/ai-connections/provider.png) · [Provider choices](evidence/ai-connections/providers.png) · [Provider connection using a mock](evidence/ai-connections/provider-connected-mock.png) · [Setup guide](evidence/ai-connections/setup-guide.png) · [Advanced settings](evidence/ai-connections/advanced.png) · [Permissions](evidence/ai-connections/permissions.png) · [Real pairing error](evidence/ai-connections/pairing-error.png) · [Real Codex connection](evidence/ai-connections/connected-codex.png) · [Mobile](evidence/ai-connections/mobile.png) · [Composer](evidence/ai-connections/composer.png) · [Light theme](evidence/ai-connections/light-theme.png)

The light theme capture used the app theme attribute. Provider captures used a deterministic model discovery mock. The Codex capture used the packaged companion, a disposable browser profile and a real Codex CLI tool call.

## Onboarding and security

The default port is hidden under Advanced settings. The guide includes commands for the private tarball in the repository, platform selection, client setup, verification and removal. Commands are copied on request. The application never executes them or edits client configuration.

The existing permission registry supplies the capability list. Read only remains the default. Changing a paired permission requires disconnecting and pairing again. The companion retains its loopback binding, origin and host validation, single use code, session token, expiry and project scope. Existing workspace tests cover revision conflicts, protected paths, approval and revocation.

The model discovery and testing flow was exercised with a deterministic provider response. No provider API key was available in the environment, so live model generation and billing were not tested. Claude Code reported the local server connected using a temporary home and local client configuration. No Claude model request was made.

Run the local dogfood script against a server on port 5201 with `node scripts/dogfood-ai-connections.mjs`. Add `--codex` to use the signed in Codex CLI for a real tool call, or `--claude` to check Claude's local server connection. These options use isolated client configuration and a temporary companion home. Codex may consume the signed in account's usage allowance.

The companion supports workspace tools only. External client conversations remain in that client. Refreshing the browser or switching projects requires a new pairing.

## Measured setup friction

A single Chromium run compared the original worktree at `a316f7597cdcb4ef91fbd0f0ee3284ce3aaa698e` with the redesign at 1440 × 900. Opening Project Options, AI Connections and the setup guide took three clicks in both versions. The number of visible form fields before expanding the guide fell from five to two. The new agent selection uses three buttons and the connection method uses two tabs, which are counted separately. The guide interaction took 455 ms before and 447 ms after in this sample. These timings include browser automation and are not a performance benchmark.

The same local package requires five manual commands for install, verification, startup, pairing and client configuration. The existing tarball removes the need to build and pack the repository first. Port configuration is only needed when the default changes.

The default browser suite disables the local completion experiment. Its six tests now skip when that experiment is disabled; all six also passed in a separate run with `VITE_LOCAL_COMPLETION_EXPERIMENT=true`. The new companion security test checks rejected origins and codes, single use, permission enforcement and revocation.
