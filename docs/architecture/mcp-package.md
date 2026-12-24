# Local MCP companion

The private 0.5.0 package requires Node 24 or later. The browser remains the workspace owner. The companion listens on IPv4 loopback and exposes external-agent access independently of Local AI and private native development.

## Install and connect

Download [the private package](../../mcp/package/releases/runium-local-mcp-0.5.0.tgz) and its [SHA-256 checksum](../../mcp/package/releases/runium-local-mcp-0.5.0.tgz.sha256) from the same reviewed revision. Verify the checksum with `shasum -a 256 -c runium-local-mcp-0.5.0.tgz.sha256` on macOS or Linux, or compare `Get-FileHash -Algorithm SHA256` on Windows. A checksum from the same source detects corruption and does not establish publisher identity.

```sh
npm install --global ./runium-local-mcp-0.5.0.tgz
runium-mcp start
```

Keep the terminal open. Open AI Connections → External Agent in Runium, connect the workspace, and approve the request in the companion terminal after checking the website, project and maximum permission. Start a tool in the external client and grant that individual connection in AI Connections. The client name is self-reported. Check the connection identifier and grant only the access needed.

Run `runium-mcp setup --apply` in a second terminal to review and approve missing Codex or Claude Code registrations. `runium-mcp setup` previews detection. Installed clients can still lack provider authentication. Existing and uncertain entries are skipped. Configuration never launches an agent task. For another MCP client, configure the stdio command `runium-mcp` with the argument `stdio`.

## Manual fallback

If terminal approval is unavailable, open Manual pairing and run `runium-mcp pair` in a second terminal. Paste the one-use code and authorize the workspace. The default port is 43127. Advanced settings supports an explicitly configured alternate port. Codes expire after ten minutes. Never share codes or session files. If the browser cannot reach loopback, check the site's local-network permission and whether the companion is running, then detect again. Browser errors cannot reliably distinguish a denied permission from a stopped service.

## Lifecycle

- `runium-mcp status` verifies the local process using its private administration credential.
- `runium-mcp doctor` reports version, Node support, port and session state.
- `runium-mcp start` and `runium-mcp connect` start the foreground companion if it is not already running. An existing instance is reported without spawning another.
- `runium-mcp start --background` explicitly starts a detached process. It does not register login startup. A detached process has no trusted terminal prompt, so use manual pairing.
- `runium-mcp stop` requests authenticated shutdown of the verified instance. It never kills a process merely because it owns a port.
- A confirmed dead process's session file can be recovered on start. An uncertain or legacy file requires local inspection. Do not remove a file while its companion is running. A port conflict is reported by the listener.

Disconnect in AI Connections to revoke the workspace and all its agents. Revoke access on an individual card to leave other agents connected. A reloaded tab requires fresh local approval. After an abrupt tab closure, the old heartbeat can take up to 15 seconds to expire before another local approval can proceed. No workspace credential is saved in browser storage. Restarting the companion clears all grants.

To remove a registration, review the client entry and use `codex mcp remove runium` or `claude mcp remove runium` for the appropriate scope. Check the client's help if the entry was configured at project scope. Stop the companion, then run `npm uninstall --global runium-local-mcp`. This does not remove unrelated client settings or project data.

Local inference remains separately paired with `runium-mcp local-ai`. Private native execution remains gated separately.

## Rebuild

```sh
node mcp/package/build.mjs
npm pack ./mcp/package/artifact --pack-destination ./mcp/package
```

The bundle includes third-party notices. The package is private and has not been published to npm. See the [connectivity assessment](../quality/companion-connectivity.md) for distribution decisions and verification.
