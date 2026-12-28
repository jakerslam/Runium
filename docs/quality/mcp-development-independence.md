# MCP development independence

## Baseline and boundaries

Dash reported clean source navigation, search, edits and scoped export, with
large repository intake, persistence, Git durability and real tests still
causing external fallbacks. See the [friction register](mcp-development-friction.md),
[Git durability investigation](git-durability-autopsy.md) and
[previous agent sessions](mcp-development-dogfood-iii.md).

The shared browser workspace owns source and persistence. The companion
requires a paired browser and separate client authorization. Agent identity,
conversation history and communication belong to the collaboration campaign.

| Lifecycle | Support | Boundary |
| --- | --- | --- |
| Acquire project | Limited | Human imports; scoped GitHub source is bounded and lacks history |
| Authorize access | Human approval | Pair workspace and authorize each client |
| Understand architecture | Limited | Bounded source relationships and language queries |
| Locate source | Supported | Search and listing may load the whole project |
| Inspect dependencies and instructions | Supported | Read safe project files; protected paths excluded |
| Implement changes | Supported | Revision bound proposals |
| Review and apply | Human approval when required | Review mode and structural operations |
| Execute tests | Limited | Browser test runner only |
| Inspect diagnostics | Limited | Browser diagnostics and build output |
| Run and inspect | Limited | Browser preview and bounded element summaries |
| Confirm persistence | Supported | Shared durable workspace save |
| Review Git | Supported | Status, history and safe file diff |
| Commit | Limited | Explicit approval for local stage and commit |
| Publish | External or graphical | No MCP push; scoped snapshots cannot push directly |
| Recover | Human approval | Checkpoint restoration |
| Resume | Limited | Reconnect and reauthorize after refresh or expiry |

## Changes

Scoped GitHub imports retain the commit and selected paths, include ancestor
configuration, and retain the existing limits. They do not include arbitrary
shared dependencies. Ranged reads load one body and bound the returned text.
Local Git proposals reuse the existing durable Git engine and require approval.
The browser test runner now supports toMatchObject, which a real Lycium test
needed. No production native gate was opened.

## Security and remaining work

Protected paths and credential checks remain active. Read requests recheck
workspace access after asynchronous loading. Git proposals bind source revision
and status and consume approval before execution. The existing browser runner
cannot run arbitrary Node or full monorepo suites. Full Git acquisition still
has gateway limits. Scoped exports require upstream reconciliation at the
recorded SHA. Private repository access and remote publication require separate
credentials and authorization. Incoming remote clients cannot reach local
loopback without an approved local arrangement.

## Reproduction

Start the development server and run
`RUNIUM_DOGFOOD_URL=http://127.0.0.1:5399/ node scripts/dogfood-mcp-scoped-lycium.mjs`.
The script imports the pinned public Lycium calculator scope into a disposable
browser profile, authorizes a local MCP client and runs the existing tests.
Set `RUNIUM_DOGFOOD_REPORT` to save measurements. The optional
`RUNIUM_DOGFOOD_AGENT=1` invokes local Codex with Ollama and may take five
minutes. It authorizes the isolated agent through the UI. No upstream writes
are performed.

## Lycium replay

At commit `997cea4d8b999366302b3e746a5a652cad39d159`, the public tree
contained 3,510 blobs. The scoped import selected the calculator and its
three model dependencies plus the existing test and ancestor configuration.
The first attempt omitted the test dependencies; the browser correctly
reported unresolved imports. Selecting those files resolved the failure.

The [before](evidence/mcp-development-independence/lycium-browser-before.json)
run passed six of seven cases. The missing matcher caused the remaining case
to fail. The [after](evidence/mcp-development-independence/lycium-browser-after.json)
run passed seven. The [scripted assignment](evidence/mcp-development-independence/lycium-scripted-assignment.json)
created a two case fraction division regression through MCP, ran it and
exported it. Both cases passed. The assignment was scripted after independent
local model attempts failed to complete. No upstream writes were made.

[Agent replay measurements](evidence/mcp-development-independence/agent-replays.json)
show the local Qwen run used 220,716 input tokens, including 208,686 cached,
and 4,900 output tokens. It attempted host commands and did not complete.
The Gemma run with shell access disabled made four recorded MCP calls and
timed out. These are exploratory runs, not a model comparison. No billing
cost was measured. Independent completion remains open.

## Independence assessment

Scores describe the bounded calculator assignment. One means completed in
Runium, half means external assistance, and zero means unavailable. A dash
means this replay did not establish a score. Weights follow the campaign
specification. Baseline acquisition reflects issue 251; baseline test support
reflects the failed matcher replay. The original Git incident was reproduced
before the fix.

| Category | Weight | Before | After | Evidence |
| --- | ---: | ---: | ---: | --- |
| Acquisition | 15 | 0.5 | 1 | Scoped public import with explicit paths |
| Source understanding | 10 | 1 | 1 | Selected source reads |
| Modification | 15 | 1 | 1 | Scripted revision bound change |
| Testing | 20 | 0.5 | 1 | Seven existing and two new browser cases |
| Git | 15 | 0 | 1 | Separate disposable project, approved stage and commit |
| Persistence | 10 | — | 1 | Immediate reload and native Git export verification |
| Rendered verification | 5 | — | — | Calculator visual review not attempted |
| Connectivity | 10 | 0.5 | 0.5 | Local pairing and client approval; remote access unavailable |

These category scores apply to the tested subset, including human approval.
No overall score is claimed because rendered verification and independent
agent completion were not established. Full Node tests, full history for the
scoped import, and remote publication remain outside this result.

## Validation

The local MCP integration replay approved stage and commit, reloaded, exported
the repository and verified its HEAD, file contents and integrity with native
Git. The unit suite passed 576 tests with one skipped before the final Git
adapter change; the release validation records the current count. Production
verification is pending deployment of this change. Existing production
behavior and external client authorization must be checked separately.
