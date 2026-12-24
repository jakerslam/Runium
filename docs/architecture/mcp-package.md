# Local MCP package

Requires Node 24 or later. A private local tarball is included in `mcp/package/releases/runium-local-mcp-0.4.0.tgz`. Install it directly with `npm install --global ./mcp/package/releases/runium-local-mcp-0.4.0.tgz`. To rebuild from the repository, install the locked dependencies and run:

```sh
node mcp/package/build.mjs
npm pack ./mcp/package/artifact --pack-destination ./mcp/package
npm install --global ./mcp/package/runium-local-mcp-0.4.0.tgz
runium-mcp doctor
runium-mcp serve
```

In another terminal run `runium-mcp pair`. In Vibe Code open AI Connections, enter the port and pairing code, select the maximum project permissions, and authorize the workspace. Start a tool in each client to request access, then approve its individual grant in AI Connections. Revoke individual clients there or disconnect the whole workspace. Restart a revoked client to request access again. Preview detected clients and proposed configuration with `runium-mcp setup`. Run `runium-mcp setup --apply` in an interactive terminal to approve each missing client entry individually. Existing or unrecognized entries are skipped. The assistant verifies additions using the client CLI. If detection cannot establish that an entry is missing, inspect it manually. Remove a new entry using the client’s documented MCP remove command.

Alternatively, configure the client explicitly with one of the following commands.

```sh
codex mcp add runium -- runium-mcp stdio
claude mcp add --transport stdio runium -- runium-mcp stdio
```

For other clients use the standard stdio command `runium-mcp stdio`. The UI also provides copyable setup commands. These commands modify client configuration only when the user runs them. The companion listens on loopback and requires the browser's local-network permission. Disconnect in AI Connections to revoke the session. Project switching revokes access. Refresh or companion restart requires a fresh pairing code and authorization. Sessions expire after one hour.

Stop the companion before updating. Install a newly built local tarball with `npm install --global /path/to/package.tgz`. Remove the executable with `npm uninstall --global runium-local-mcp` and remove the client entry with the client's documented MCP remove command. The local session file is removed on normal companion shutdown. If a crash leaves a stale session file, verify no companion is running before removing it.

For local inference, run `runium-mcp local-ai` and follow the [Local AI setup](../native-local-ai/README.md). This capability uses separate pairing from MCP.

The generated package is private and is not published. Registry lookups for runium-mcp, @runium/mcp and @runium/local-mcp returned 404. This does not establish ownership of any npm name or scope. Publishing requires the owner's approval and verified npm ownership. The bundle includes third-party notices. Rebuild and verify the artifact after changes to the companion or its dependencies.
