# Connectivity and integration experience

## Baseline and scope

The baseline was origin/main at fa19022, version 0.12.0. Existing facilities include GitHub smart HTTP and REST, a local Git workspace, hosted BYOK inference, browser/local model discovery, the companion MCP server, pairing and per-project access review, Supabase connections, and an Integrations page. GitHub credentials were entered separately during import and Git operations. The import page had no account repository browser. Provider selection and connection management were primarily inside the workspace. Runium's MCP server exposed workspace tools to external clients; Runium had no incoming MCP client.

This change reuses the GitHub client, Git gateway, provider gateway, model preferences and companion. It adds a shared in-memory GitHub connection, paginated repository browsing, a provider directory, Anthropic and OpenRouter adapters, direct switching across configured models, and a project-scoped browser MCP client using the existing SDK. The MCP client requires explicit approval for every tool invocation. Results can be explicitly attached to the Vibe draft.

## Setup comparison

Counts describe Runium-controlled actions from the relevant page. Typing or pasting a credential is one field entry. Provider sign-in, token creation and external approvals are additional.

| Workflow | Before | After |
| --- | --- | --- |
| Public GitHub import | Paste URL, import | Paste URL, import |
| Private GitHub import | Open private access, enter token, paste URL, import | Open Connect GitHub, enter token, verify, select repository, import |
| Returning to GitHub within the tab | Re-enter token in the relevant surface | Reuse the verified connection |
| Provider setup | Open workspace settings, select provider, enter key, connect | Choose provider in Integrations or workspace, enter key, connect |
| Switching configured models | Select provider, then model | Select the model in the composer |
| Incoming MCP | Not available | Enter trusted HTTPS URL and optional bearer token, connect, review and approve each call |
| External agent | Select client, follow companion setup and pair | Existing companion discovery and approval remain available from Integrations |

A single baseline live public import measured 1,493 ms. A single updated live local browser run measured 914 ms for GitHub token verification and 1,183 ms from public import submission to workspace navigation. The repository list was already visible when timing began after verification, so the observed 13 ms is a UI readiness check, not a network latency measurement. These are automated timings on one machine under concurrent test load. They do not include human input or GitHub token creation. Hosted inference and external client setup times were not measured.

Repository browsing trades initial token verification for direct selection on subsequent imports. Public URL imports still work without a token. The repository search filters loaded pages; load more to search additional pages. Branch and full-history options are disclosed on demand. Key verification and model discovery do not establish successful inference. The optional model test may incur provider charges.

## Compatibility and verification

| Connection | Authentication and transport | Setup | Verification and limitations |
| --- | --- | --- | --- |
| GitHub | Fine-grained PAT, REST and fixed GitHub smart HTTP gateway | Account token or public URL | Live account verification, repository discovery and public import tested locally. Token remains in tab memory. Private clone and write access depend on token scope. Gateway transfer limits apply. |
| OpenAI | BYOK, fixed API | Key and discovered model | Gateway fixture tests; live inference requires a key and credits. |
| Anthropic | BYOK, native model listing and OpenAI-compatible text chat | Key and discovered model | Native authentication fixture tested. Compatibility endpoint supports text-only requests here. Live inference unverified. |
| Google Gemini | BYOK, native catalog and compatible text chat | AI Studio key and model | Existing gateway fixtures; live inference unverified. |
| OpenRouter | BYOK, key validation followed by catalog and compatible chat | Key and model | Invalid-key fixture tested. Live inference unverified. |
| Ollama Cloud | BYOK, fixed compatible API | Cloud key and model | Existing gateway fixtures; live inference unverified. |
| Local Ollama | Existing companion pairing and local discovery | Start companion and pair | Existing browser lifecycle fixtures. Local production activation retains its existing restrictions. |
| Incoming MCP | Streamable HTTP, optional bearer token | HTTPS URL or credential-free JSON import | Browser protocol fixture covers initialization, discovery, approval, call and disconnect. Browser CORS and server authentication must permit access. OAuth, stdio execution and arbitrary headers are unsupported. |
| Outgoing MCP | Existing local companion, scoped pairing and stdio client configuration | Codex, Claude Code, Cursor or generic client | Existing companion and browser tests. Cursor uses a copyable manual configuration. Real external client approval and installation depend on the host. |
| Supabase | Existing connection workflow | Existing settings dialog | Unchanged. Live account verification was not performed. |

GitHub authorization is session-only. OAuth or GitHub App installation would require an app registration and deployment configuration. Runium does not persist secrets in browser storage or project exports. Reopening a tab after reload requires entering credentials again. Model preferences can persist independently of keys. Provider requests pass through Runium's fixed-host gateway. Git requests may forward a token through the fixed GitHub gateway. Incoming MCP requests go directly to the chosen server, with redirects and cross-origin requests blocked.

MCP tool descriptions and results are untrusted. Tool calls are never automatically executed and cannot grant workspace permissions. Server configuration import rejects commands, embedded credentials and unsupported fields. Browser-direct HTTPS connections require a trusted server with compatible CORS. No general-purpose proxy or native execution endpoint was added.

## Design references

The selected patterns use a searchable repository list, progressive disclosure, explicit authorization, and separate controls for incoming tools and outgoing agents. Relevant official references include [GitHub repository REST API](https://docs.github.com/en/rest/repos/repos), [MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports), [VS Code MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration), [GitHub MCP server](https://github.com/github/github-mcp-server), [OpenRouter authentication](https://openrouter.ai/docs/api_reference/authentication), and [Anthropic compatibility](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk).

## Evidence and limitations

Screenshots in [connectivity integration evidence](evidence/connectivity-integration/) compare the baseline and updated surfaces in light and dark themes. Account and repository data in screenshots are deterministic fixtures. The browser MCP test uses a deterministic JSON-RPC server fixture. No hosted provider inference was billed during verification. Live external client configuration, OAuth registration and remote MCP credentials remain dependent on external setup.

The verification suite includes input boundary tests, provider authentication fixtures, browser connection lifecycle tests, source-size and serverless checks, companion checks, and a production build. Full browser suite results and any remaining failures are recorded with the release review.

## Validation record

The initial full browser run reported 248 passed, 16 skipped and 7 failed. Two failures reflected the changed connection tab count and one reflected the new disclosure. The updated connection polish tests passed in a separate run and the project lifecycle test passed with the new disclosure interaction. The four remaining failures passed in an isolated 31-test rerun of the affected suites. The focused connectivity browser tests passed, including Cursor configuration and bearer-token redaction. This is a combined result across runs, and a single clean full-suite rerun has not been established.

The unit suite, targeted provider and MCP input tests, source-size ratchet, override registry, serverless ESM check, companion checks, engineering health report and production build were run locally. The current scope retains the native production gate and does not enable remote access to the local companion. External authorization registration, paid hosted inference, real Cursor installation and live remote MCP authentication remain unverified.
