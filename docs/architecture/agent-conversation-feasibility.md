# Embedded agent conversations

The current supported path is an external MCP client paired to the browser workspace. Vibe Code's direct provider chat remains separate. Generic MCP does not define a conversation transport.

OpenAI documents the [Codex SDK and app server](https://developers.openai.com/blog/codex-as-a-platform). The app server provides threads, streaming events, interruption and approvals. Its [authentication documentation](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server) describes an explicit OAuth integration. Runium does not read or transfer existing subscription tokens. The [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) and [Claude Code compliance guidance](https://code.claude.com/docs/en/legal-and-compliance) require a supported user authentication and billing path.

## Release gate

The installed Codex CLI exposes an experimental app-server transport. Its read-only sandbox still permits host reads. A working MCP connection alone does not prevent built-in agent tools from accessing the host. Runium has not verified a portable deny-by-default configuration that restricts all built-in tools, network access and filesystem reads while preserving MCP, streaming and approvals. The browser cannot launch a local process directly.

Consequently no embedded agent conversation is enabled. A future opt-in companion adapter needs an independently tested isolation boundary, explicit process lifecycle, authenticated loopback transport, real approval forwarding, cancellation and provider-specific consent. External Codex clients remain usable. Claude authentication previously returned 401; an owner must sign in using Claude Code's supported flow before live verification. Never copy credentials into Runium.
