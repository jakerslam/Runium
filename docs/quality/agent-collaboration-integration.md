# Agent collaboration integration

## Scope and evidence

The integration extends the existing Vibe conversation repository, local Development Coordination provider and paired MCP companion. The [architecture](../architecture/agent-collaboration.md) describes the contracts and authorization boundary. The owner can associate an agent, assign a local task, share a conversation, save an instruction and inspect its acknowledgement and response.

The [two-agent browser test](../../e2e/agent-collaboration-mcp.spec.ts) uses two independent MCP SDK clients over real stdio connections, the local companion and the browser dispatcher. It exercises separate identities and assignments, shared and private prompts, source edits, instruction acknowledgement, responses, revocation and reconnection. The conversation fixture is seeded in the disposable browser profile. The tool calls and workspace changes use the actual transport. The [UI test](../../e2e/agent-collaboration-ui.spec.ts) covers the owner flow and reload.

## Security and durability

The unit tests cover forged authorization objects, project isolation, revoked grants, expiry, credential replacement and idempotent acknowledgement. The browser test checks that one agent cannot retrieve another's instructions or private conversation. Read and write grants are separate. Source permissions remain controlled by the existing MCP pairing. Tool outcomes recorded by the workspace are distinguished from agent reports.

Collaboration writes await IndexedDB transaction completion. The tests exercise reload with the same browser profile. Browser storage can still be cleared or evicted. The local companion requires an open paired workspace. No cross-device synchronization or background delivery is provided.

## Performance

The [measurements](evidence/agent-collaboration/metrics.json) are one Chromium run with two agents. Tool timings include the stdio client, companion polling, browser dispatch and audit writes. Session restoration includes page reload and opening the participant list. List rendering includes the click and visibility assertion. Snapshot sizes measure serialized public records, excluding credential hashes and IndexedDB overhead. The small fixture does not establish performance at large project sizes.

## Interface evidence

The following screenshots were captured from the actual interface using disposable local records and an agent progress report. They show [Light](evidence/agent-collaboration/agents-light.png), [Dark](evidence/agent-collaboration/agents-dark.png) and [narrow](evidence/agent-collaboration/agents-narrow.png) layouts. The screenshot fixture uses the collaboration API directly and does not establish external transport.

## Client compatibility

| Client | Status |
| --- | --- |
| MCP SDK stdio | Two clients verified through the companion and browser. |
| Codex CLI | Codex CLI 0.167.0 with local Ollama gemma4:12b passed the [client test](../../e2e/agent-collaboration-codex.spec.ts) against the local production build. The client retried identity after owner authorization, retrieved a shared prompt and instruction, acknowledged, inspected files, reported progress and published a response. |
| Claude Code | Official documentation supports local stdio MCP servers. An authenticated Claude Code collaboration session has not been independently verified. |
| Dot and Dash | These are project agent names. No distinct client configuration or execution endpoint was supplied for either. The two-agent test demonstrates the supported protocol path using separate credentials. Live sessions under their existing harnesses remain outstanding. |

## Reproduction

Run `npm run typecheck`, `npm test` and `npm run build`. Run the two browser specs against the Vite development server. Set `RUNIUM_COLLABORATION_METRICS` to an output path to capture timing and public snapshot size. To run the real Codex CLI test, set `RUNIUM_REAL_CODEX=1` with Codex and Ollama installed and the selected local model available. Set `RUNIUM_CODEX_MODEL` to select a different installed model.

## Release status

PR [#253](https://github.com/jakerslam/Runium/pull/253) was merged. GitHub Pages served production build 0.18.0-build.236 at `cf55181c33e92eb578d7edb6b9010fd14db02187`. A fresh browser associated an agent, saved an instruction and restored it after reload. A real MCP SDK stdio client then retrieved and acknowledged an instruction and published a response visible to the owner. The browser was granted local-network access for pairing. See the [production verification record](evidence/agent-collaboration/production-verification.json).

A later Vercel production check served version 0.21.0 at `85925348bb720d9d8c9e0e9583e9dcfc724e7735`, with a local changes marker in its build identity. A disposable browser and local companion completed the same real MCP instruction round trip there. The earlier Vercel deployment had been rate limited. Dot and Dash live harness verification remains outstanding.
