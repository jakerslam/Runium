# Coding playground references

Reviewed 2026-12-22. These profiles focus on the shortest edit-run-share loop and the point where a lightweight playground becomes a broader hosted development product.

## CodePen 2.0

- **Product / official sources:** [CodePen](https://codepen.io/), [features](https://codepen.io/features), [2.0 overview](https://blog.codepen.io/docs/what-changed/), [Blocks](https://blog.codepen.io/docs/pens/blocks/), [files](https://blog.codepen.io/docs/pens/files/), [versions](https://blog.codepen.io/docs/pens/versions/), [API v2](https://blog.codepen.io/docs/api/api-v2/).
- **Repository / license:** No public source repository for the hosted product was identified; hosted proprietary service.
- **Capabilities and architecture:** Files and folders, editor tabs, preview/build output, configurable compiler Blocks, npm package import maps, saved versions, assets, embeds, sharing, collaboration, hosted deployment and an API v2 for scripts/CI/editors/AI agents. Public docs describe a hosted compiler and application services; internal service architecture is not public.
- **Interaction and visual strengths:** It retains the recognizable pen workflow while expanding into file navigation, processor configuration, versions and deployable output. Blocks give stack configuration a named UI and configuration files rather than making each project convention implicit.
- **Limitations and infrastructure:** Account, plan and service boundaries differ from local tools. Hosted compiler breadth, social features, CDN assets and deployment need CodePen-operated services. The documented package and file experience is broader than a single three-pane editor, but account-gated features can add workflow friction. See the existing pain register for reported user friction and its evidence limits.
- **Reusable implementation / Runium lesson:** Reuse workflow concepts only: explicit project files, ordered processor configuration, versions and asset references. Do not copy code; no product source is public. Runium has a browser-safe processor subset, local versions, files, assets, export and user-owned Pages publishing. Keep those boundaries explicit rather than equating them with CodePen hosted services.
- **Evidence / confidence:** Official feature and editor docs directly support the listed capabilities (**high**). No authenticated CodePen task was run for this research pass; equivalence and reliability claims are **not established**.

## JSFiddle

- **Product / official sources:** [JSFiddle](https://jsfiddle.net/), [getting started](https://docs.jsfiddle.net/getting-started), [docs](https://docs.jsfiddle.net/).
- **Repository / license:** No public source repository for the hosted product was identified; hosted proprietary service.
- **Capabilities and architecture:** Three code panels (HTML, CSS, JavaScript), a result panel, framework/preprocessor options, run, save/update, fork and versioned URLs. The service stores and executes shared fiddles; implementation details are not publicly documented.
- **Interaction and visual strengths:** Small, direct surface area for a reproducible browser snippet; code/result separation and a clear Run action. This is a useful counterweight to IDE-heavy defaults.
- **Limitations and infrastructure:** Persistence, account, current plan and framework behavior should be checked in the product. No full local-project runtime or general operating-system environment is established by the reviewed getting-started guide. Its public documentation gives a narrower picture of architecture than StackBlitz or CodeSandbox.
- **Reusable implementation / Runium lesson:** Keep one-step create/edit/preview and a compact default workspace available even when the same project has a professional workbench. A source/preview layout is a product interaction pattern, not reusable source code.
- **Evidence / confidence:** Official documentation verifies the panel, run, save/fork and base-version conventions (**high**). Current authenticated workflow and limits were not exercised in this pass (**medium** for total product coverage).

## JS Bin

- **Product / official sources:** [JS Bin](https://jsbin.com/), [help](https://jsbin.com/help/why-register/), [source repository](https://github.com/jsbin/jsbin).
- **Repository / license:** Public MIT repository. Repository existence does not establish current maintenance or that every hosted service asset is covered by the repository license.
- **Capabilities and architecture:** A classic browser playground for HTML/CSS/JavaScript experiments and saved bins; public help describes account registration and sharing. The repository is the available implementation reference; hosted operation may include separate service code and configuration.
- **Interaction and visual strengths:** Minimal panels and immediate experimentation are the relevant precedent. Its small conceptual model makes it useful for understanding what to omit in a first-use playground.
- **Limitations and infrastructure:** Current maintenance cadence and present-day service behavior were not independently established in this pass. Treat older public issue reports as historical evidence unless a current reproduction exists. A self-hosted instance still needs hosting, persistence and operational maintenance.
- **Reusable implementation / Runium lesson:** Study its minimal workflow and source only after confirming repository activity, license obligations and which code actually serves the product. Do not assume the old source describes the current hosted service.
- **Evidence / confidence:** Official landing/help and repository links are available; current product behavior and repository maintenance were not verified by direct use (**medium**).

## CodeSandbox

- **Product / official sources:** [CodeSandbox](https://codesandbox.io/), [product overview](https://codesandbox.stream/docs/learn), [SDK](https://codesandbox.stream/docs/sdk), [SDK core concepts](https://codesandbox.stream/docs/sdk/core-concepts).
- **Repository / license:** The hosted product and VM infrastructure are proprietary. Public SDK/package source can exist separately; review each package repository and license rather than applying one license to the service.
- **Capabilities and architecture:** Official docs distinguish browser sandboxes with framework-specific browser bundlers from VM sandboxes. Browser projects run in the client and can keep bundling while disconnected from the service; VM environments use isolated Firecracker virtual machines. Both editor types use a VS Code for the web derivative. The SDK can provision VM sandboxes for browser IDEs and agents.
- **Interaction and visual strengths:** Fast templates and a growth path from small browser examples to full VM workspaces. Keeping the editor familiar while changing compute environment is a useful interface pattern.
- **Limitations and infrastructure:** Browser sandboxes emulate framework defaults and do not support all advanced or custom build configurations. VM sandboxes require hosted compute, lifecycle management, quotas, networking and costs. “Sandbox” describes more than one execution model, so specify which one is meant.
- **Reusable implementation / Runium lesson:** Treat local browser compilation and a hosted VM as separate runtime adapters behind a stable project interface. Do not introduce a cloud mode until recurring demand justifies operational cost and security work.
- **Evidence / confidence:** Official docs directly distinguish the modes and SDK architecture (**high**). The maintained status and license of any selected SDK package must be checked separately at acquisition time.

## StackBlitz and WebContainers

- **Product / official sources:** [StackBlitz](https://stackblitz.com/), [available environments](https://developer.stackblitz.com/guides/user-guide/available-environments), [WebContainer API](https://developer.stackblitz.com/platform/api/webcontainer-api), [browser support](https://developer.stackblitz.com/platform/webcontainers/browser-support), [importing projects](https://developer.stackblitz.com/guides/user-guide/importing-projects).
- **Repository / license:** StackBlitz and its WebContainer runtime are vendor products; the public API is documented, but no complete source repository for the commercial runtime was identified. Bolt’s separate open-source application code is profiled under [AI development](ai-development.md#bolt).
- **Capabilities and architecture:** StackBlitz documents a lightweight browser playground environment and WebContainers, a Node-compatible environment implemented with browser technology. WebContainers expose a public API and can power a custom UI. GitHub import and source-of-truth sync are documented.
- **Interaction and visual strengths:** A project can move from a small demo into a file-based project with terminal and server preview without leaving the browser. Embeds and repository links reduce setup work for reproductions.
- **Limitations and infrastructure:** Package/native compatibility, browser memory, cross-origin isolation and service-worker policy affect the runtime. The official browser support page includes browser-specific constraints and should be rechecked before any adoption. Some technologies and packages do not run even if import succeeds.
- **Reusable implementation / Runium lesson:** Evaluate the API only against Runium’s actual project, security and cost needs. Browser-local filesystem and preview remain simpler for the current scope; WebContainers are a candidate future adapter, not a committed dependency.
- **Evidence / confidence:** Vendor docs directly support architecture and stated compatibility limits (**high** for documented behavior; no independent compatibility benchmark was run).
