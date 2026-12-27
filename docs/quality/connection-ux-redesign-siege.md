# Connection UX redesign

## 1. Audit

The previous dialog combined provider selection, credentials, setup instructions, pairing, permissions and management. Its tab bar exposed implementation categories before users could choose their goal. MCP configuration and agent prerequisites competed with the primary action. Returning users had to revisit setup. The old local UI also displayed steps that might already be complete.

## 2. Running build

The owner URL is [localhost:5174](http://localhost:5174). The listener was Node/Vite, PID 93158, with working directory `/Users/jay/Document (Lcl)/Coding/Runium`. The initial checkout was `feat/vibe-toolbar-header-architecture` at `2d9a398`. Existing Pro Dev and terminal changes were preserved in `0fcd157` and a local backup branch. The redesign was applied in the owner checkout, with Vite serving source directly.

The locally integrated merge is `25a9ed4` with `a5690e0` containing the redesign and `f224c67` as the then-current origin/main. The earlier `04952c3` merge included PR 210. PR 211 added the brand assets already used by the redesigned picker. Its merge retained the redesigned components. Development metadata reports version 0.14.0-dev. Screenshots below were captured against the running owner URL. The About metadata is generated at server start and can lag subsequent commits until regenerated. The application is available locally. No remote deployment is asserted.

## 3. Reference inventory

Official documentation was consulted for [ChatGPT connected apps](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt), [VS Code model configuration](https://code.visualstudio.com/docs/agent-customization/language-models), [MCP setup](https://code.visualstudio.com/docs/agent-customization/mcp-servers) and [MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). These informed service-first selection, contextual configuration and explicit trust decisions. Authenticated external interfaces were not inspected, so this is not a visual parity assessment of those products. The owner's supplied screenshots were the visual reference.

## 4. Design tournament

Rendered prototypes are in [the prototype page](evidence/connection-ux-redesign/prototypes.html).

| Candidate | Render | Assessment |
| --- | --- | --- |
| A, compact picker | [A](evidence/connection-ux-redesign/candidate-A.png) | Clear service choice, but weak return-user management. |
| B, connection manager | [B](evidence/connection-ux-redesign/candidate-B.png) | Good for health and reuse, with too much information for first use. |
| C, guided onboarding | [C](evidence/connection-ux-redesign/candidate-C.png), [setup](evidence/connection-ux-redesign/candidate-C-setup.png) | Selected for intent-first entry, contextual actions and reuse. |

## 5. Information architecture and visual target

The general entry offers AI models, local models, external coding agents and MCP tools. Contextual entry skips the category screen. A compact dialog uses bordered intent rows, a two-column provider grid, a back control and one primary action per stage. Existing connections appear before new setup. The supplied reference's restrained light surfaces and purple actions carry through to the dark theme.

## 6. Implemented workflows

- Hosted models use the supported provider catalog. The key form links to the provider's key page, explains session handling and charges, and validates model discovery without a paid inference call. Users select a discovered model and return to their conversation. Existing models can be reused.
- Local models restore an authorized session where available, discover models and offer pairing or setup guidance when needed. Single-model discovery can select the only model automatically. Maintenance actions are under a disclosure.
- External agents select the client first, check the expected companion endpoint, then present project access and permission review. Client configuration remains available when needed. A successful companion pairing alone does not authorize a client.
- MCP starts with integration choices, including GitHub, custom setup and configuration import. Existing tools remain inspectable. Tool approval is retained.

## 7. Screenshots and visual review

[Evidence directory](evidence/connection-ux-redesign/) contains light and dark captures. The `before-light-*` and `before-dark-*` images are actual initial owner-instance views. The `before-fixture-*` images show comparable states on the historical checkout at 0fcd157. The `fixture-*` images show the updated owner instance with deterministic test responses. Fixture credentials and simulated connection results are not live provider verification.

| Flow | Before | After |
| --- | --- | --- |
| Entry | [Before](evidence/connection-ux-redesign/before-fixture-light-01-entry.png) | [After](evidence/connection-ux-redesign/fixture-light-01-home.png) |
| Provider choice | [Before](evidence/connection-ux-redesign/before-fixture-light-02-providers.png) | [After](evidence/connection-ux-redesign/fixture-light-02-providers.png) |
| Key entry | [Before](evidence/connection-ux-redesign/before-fixture-light-03-credentials.png) | [After](evidence/connection-ux-redesign/fixture-light-03-credentials.png) |
| Local setup | [Before](evidence/connection-ux-redesign/before-fixture-light-05-local-unpaired.png) | [After](evidence/connection-ux-redesign/fixture-light-05-local-unpaired.png) |
| Agent access | [Before](evidence/connection-ux-redesign/before-fixture-light-12-workspace-access.png) | [After](evidence/connection-ux-redesign/fixture-light-12-workspace-access.png) |
| Tools | [Before](evidence/connection-ux-redesign/before-fixture-light-14-tools.png) | [After](evidence/connection-ux-redesign/fixture-light-14-tools.png) |

Compared with candidate C, the rendered implementation retains the intent rows and focused setup. Provider choice is a grid, while tools remain a list to accommodate descriptions. The actual dialog is narrower than the supplied reference. The local companion-paired capture (06) shows an already selected local model, since the local runtime requires pairing before discovery. It does not prove unpaired discovery. Visual checks covered light and dark layouts and narrow viewports. The reference comparison is a manual review, without a separate human reviewer.

## 8. Friction and dogfood

First-time setup was exercised through the rendered browser with simulated provider discovery, companion authorization and MCP responses. Returning-user flows covered model reuse, connection management and recovery. The browser tests also cover draft preservation and separate conversation preferences.

For a hosted model, counting clicks from the connection dialog and excluding typing, the old tab-and-dropdown path required opening the provider list, choosing a provider, connecting and using the model. The new contextual path requires choosing a provider, connecting and using the model. From the general entry, selecting AI models adds one click. The benefit is therefore most direct for contextual entry, with the general entry trading an extra choice for clearer intent. These are path counts, not timed user-study measurements. Explicit authorization remains a required action.

### Walkthrough record

The following paths start at the relevant connection entry and exclude typing. Counts are manual counts of visible selections and submissions, with a dropdown selection counted as two clicks. They exclude external account creation and installation. Browser fixture actions are recorded in the capture scripts.

| Flow | Required actions after opening | Fields | Setup stages | External prerequisites and decisions |
| --- | --- | --- | --- | --- |
| New hosted provider | Choose provider, enter key, Connect, Use model | Key | Picker, credentials, model | Obtain key externally if needed. Provider charges may apply to later inference. |
| Existing hosted model | Open model selector, choose model | None | Selector | Existing valid session. |
| Local model | Enter pairing code, submit, select model if needed, Use local model | One-time code | Pairing, models | Install and start Ollama and companion if absent. Generate code in terminal. |
| External agent | Choose client, check companion, review workspace access, authorize workspace, configure client, authorize agent | Permission choice if changed | Client, setup, access, client authorization | Install/configure companion and client if absent. Explicit project and agent access. |
| GitHub MCP | Choose GitHub, enter token, Connect | Token | Picker, credentials | Obtain token externally. Approve each tool invocation. |
| Custom MCP | Choose custom, enter URL and optional token, Connect | URL, optional token | Picker, configuration | Supported HTTPS endpoint and browser access. Approve tool invocation. |
| Imported MCP | Choose import, paste JSON, review configuration, Connect | JSON, optional token | Picker, import, review | Review endpoint and provide credentials separately. |
| Existing MCP | Open tools and expand available tools or management | None | Management | Existing session and explicit tool approval. |
| Recovery | Reopen the affected provider, replace key, Connect, Use model | Replacement key | Credentials, model | Obtain a valid key if needed. |

External context switches depend on whether the user already has credentials and software. Connection and first-operation wall-clock times were not measured with live services. Fixture timings are not representative of provider or installation latency. The historical and new screenshots permit visual comparison, but some setup states differ because the new flow skips completed steps.

## 9. Security and integration verification

Existing credential and companion services remain the authority. Provider key entry is session-scoped. No automatic paid inference is performed during validation. Local requests use the expected loopback service and existing pairing checks. Project permissions and tool approval remain explicit. No installation commands are run automatically. Existing project data and conversation storage were preserved.

Browser tests exercised hosted validation and failure handling, local pairing and streaming with fixtures, project-scoped companion authorization and reconnection, MCP approval, and conversation continuity. The companion reconnection and Dogfood IV tests also exercised the local companion process. Live hosted inference, real external client installation and third-party MCP service authorization were not verified with owner credentials. Local discovery cannot establish external client installation, so the UI does not claim it does.

## 10. Regression and release status

The unit suite passed 549 tests with one skipped. Type checking passed. The production build passed with existing bundler warnings about large chunks and browser-externalized modules. The targeted browser suite passed all 26 tests on the integrated checkout. An initial run had one outdated test step for the newly disclosed disconnect action. The corrected test passed individually and in the full rerun. The redesign is integrated locally with the fetched main branch through PR 211. Remote publication and production deployment remain unverified.

## 11. Reproducing evidence

Run `node scripts/capture-connection-ux.mjs` with the owner development server on port 5174 and Playwright Chromium installed. The script uses isolated browser contexts and deterministic service fixtures. The historical capture script requires the old checkout served on port 5193. The prototype page can be opened directly in a browser.
