# AI Connections polish

## Result

One dialog now uses a three-option selector, shared form styling and a persistent footer. Local setup has two expandable instructions and a pairing field. API keys are masked by default, with visibility, help and clear connection states. External Agent keeps project-scoped authorization and shows the OpenAI and Claude brand symbols. The OpenAI symbol follows the [Codex brand guidance](https://openai.com/brand/). Asset attribution is in `src/assets/brand/README.md`.

## Visual evidence

[Evidence directory](evidence/ai-connections/) contains before and after screenshots for Local AI, API Key and External Agent, both disconnected and connected with mocked endpoints. The additional light and dark screenshots cover 390px and 1440px. [Geometry measurements](evidence/ai-connections/geometry.json) cover both themes at 320, 375, 390, 480, 768, 1024, 1440 and 1920px. Measurements are CSS pixels in Chromium, with reduced motion enabled. The baseline is main at 7071416.

At 1440px in dark mode the disconnected measurements were as follows.

| Method | Dialog before / after | Header before / after | Selector before / after | Content before / after | Footer before / after | Scroll before / after |
| --- | --- | --- | --- | --- | --- | --- |
| Local AI | 520×529 / 580×524 | 81 / 78 | 82 / 44 | 260 / 325 | 93 / 63 | 0 / 0 |
| API Key | 520×557 / 580×501 | 81 / 78 | 82 / 44 | 287 / 302 | 93 / 63 | 0 / 0 |
| External Agent | 520×760 / 580×764 | 81 / 78 | 82 / 44 | 490 / 565 | 93 / 63 | 73 / 0 |

The agent dialog is slightly taller in this viewport because it exposes the conversation boundary and project permissions. On smaller screens the content scrolls independently of the header and footer. The after measurements showed no horizontal panel overflow. Visible controls before / after were 8 / 12 for Local AI, 7 / 9 for API Key and 24 / 25 for External Agent. Counts include disclosure summaries and selector triggers.

## Design comparison

The [candidate screenshots](evidence/ai-connections/) show rendered Runium components. A is the implemented design. B and C are static browser-rendered visual prototypes, without functional wizard or manager flows.

| Criterion | A · Compact configuration | B · Guided wizard | C · Connection manager |
| --- | --- | --- | --- |
| Visual consistency | Shared forms and footer | Consistent steps | Consistent summaries |
| Setup clarity | Expandable guidance beside fields | Strong sequencing | Setup hidden until expanded |
| Space efficiency | Good | Moderate | Best when connected |
| First-time use | Direct with optional guidance | Clear sequence | More discovery needed |
| Returning use | Direct actions | Extra steps | Fast summaries |
| Responsive behavior | One row and scrolling | One step at a time | Compact |
| Permission transparency | Visible before authorization | Requires a dedicated step | Must expand before consent |
| Implementation complexity | Moderate | Higher | Moderate |

A combines direct configuration with optional guided setup and compact connected summaries. It avoids an extra wizard for API keys and keeps authorization visible.

## Reference review

This was documentation and screenshot review, not hands-on use of the external products. [VS Code](https://code.visualstudio.com/docs/agents/run/manage-mcp-servers) separates server management from setup. [Cursor](https://cursor.com/guides/coding-agent-mcp) distinguishes project and user configuration. [Codex](https://developers.openai.com/codex/mcp) and [Claude Code](https://code.claude.com/docs/en/mcp) document explicit client configuration. [LM Studio](https://lmstudio.ai/docs/cli/serve/server-start) exposes local runtime status and startup. [Ollama](https://docs.ollama.com/quickstart) distinguishes local models and cloud sign-in. [Replit](https://docs.replit.com/core-concepts/project-editor/app-setup/secrets) treats credentials as sensitive configuration. [VS Code model configuration](https://code.visualstudio.com/docs/agent-customization/language-models) separates model selection and provider credentials.

## Setup and verification

- Local AI requires starting Ollama and the companion, copying its one-time code, connecting, selecting an installed model and choosing Use local model. Instructions are optional expansions.
- API Key requires selecting a provider, entering a key, connecting and selecting Use provider. Provider model tests remain available.
- External Agent requires installing the private companion, configuring the client, starting the companion and generating a code, then entering the code and explicitly authorizing the project. Client selection identifies instructions only.
- Returning users retain the preferred method, agent and existing provider/model preferences. Connection credentials remain in memory and are not proof of an active connection after reload.
- Starting from an open dialog, the typical UI flow takes 5 actions for Local AI (select tab, enter code, connect, select model, use), 5 for API Key (select tab, select provider, enter key, connect, use), and 4 for External Agent (select tab, select agent, enter code, authorize). Permission changes and optional setup expansions add actions. These counts exclude terminal installation and startup.
- Real local verification used the installed Ollama qwen2.5:0.5b model and received a chat response. A real MCP client called read-only list_files against a paired project, then access was revoked. No live API provider credentials were supplied for this campaign. Provider success and failure cases were tested with mocked responses.
- Browser regression tests cover keyboard tabs, focus restoration, key visibility, invalid credentials, pairing failure and cancellation, permission selection, disconnection, responsive layouts and both themes. The native Local AI browser test covers streaming and disconnect behavior. Unit tests and the production build are recorded in the PR checks.

## Security and remaining friction

API requests pass through Runium to the selected provider. Provider billing applies. Pairing codes and API keys are never written to persistent browser storage by this dialog. Workspace permissions default to read only and remain separate from Local AI pairing. Agent-reported identity is unverified. The native development runtime remains separately gated.

The private companion package still requires Node 24 and manual installation. The browser cannot reliably detect an unpaired local runtime. Browser local-network permission may be needed. A unified installer could simplify setup later while keeping separate capability grants and revocation. No transport or installation changes were made.
