# Cloud development references

Reviewed 2026-12-22. Cloud execution is a runtime and security commitment, not just a button in the editor. These profiles separate browser compute from remote virtual machines and containers.

## StackBlitz WebContainers

Canonical product profile: [StackBlitz and WebContainers](coding-playgrounds.md#stackblitz-and-webcontainers).

**Cloud/runtime view:** Node-compatible execution inside the browser tab can avoid a conventional remote VM, but it depends on Web Platform features, browser policy, memory and package compatibility. This is distinct from managed cloud compute.

## CodeSandbox

Canonical product profile: [CodeSandbox](coding-playgrounds.md#codesandbox).

**Cloud/runtime view:** Its browser sandboxes and Firecracker-backed VM sandboxes are separate execution tiers. The SDK creates and manages remote VM environments for product integrations and agents; lifecycle and idle/persistence policies affect both cost and recovery.

## GitHub Codespaces

- **Product / official sources:** [Codespaces](https://github.com/features/codespaces), [overview](https://docs.github.com/en/codespaces/about-codespaces/what-are-codespaces), [dev containers](https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers), [lifecycle](https://docs.github.com/en/codespaces/about-codespaces/understanding-the-codespace-lifecycle).
- **Repository / license:** Managed GitHub service is proprietary. The open Dev Container Specification and implementation repositories are separate; Codespaces is not open source because it uses devcontainer.json.
- **Capabilities and architecture:** A codespace is a cloud-hosted Docker development container running on a virtual machine. Repository-level devcontainer configuration can specify image, tools, runtimes and lifecycle commands. Persistent workspace data survives stop/restart; compute and storage are billed by service rules.
- **Interaction and visual strengths:** Familiar VS Code experience in desktop or browser, environment reproducibility from source-controlled configuration, and remote compute close to repository operations.
- **Limitations and infrastructure:** Requires GitHub identity, network and cloud capacity; startup, rebuilds, quotas and billing are operational concerns. A project’s post-create scripts and devcontainer supply chain are part of the trust boundary.
- **Reusable implementation / Runium lesson:** Study devcontainer.json as a portable description of development environments. A Codespaces integration would be a connector to a user-owned cloud service, not a Runium-hosted runtime. Do not silently imply local-first or no-cost operation.
- **Evidence / confidence:** Official docs directly establish container/VM architecture and lifecycle behavior (**high**).

## Replit

Canonical product profile: [Replit](ai-development.md#replit).

**Cloud/runtime view:** Replit combines managed project workspaces, AI and deployment. It is a holistic hosted product reference, not an isolated runtime package. Exact underlying infrastructure is not disclosed by the reviewed docs.

## Eclipse Theia

Canonical product profile: [Theia](professional-ides.md#eclipse-theia).

**Cloud/runtime view:** Theia is a framework for composing a browser frontend with a backend/workspace service; adopters operate and secure the environment. Theia itself is not a managed cloud provider.

## Architectural comparison

| Runtime style | Example | User-visible benefit | Cost or constraint | Runium status |
| --- | --- | --- | --- | --- |
| Static browser preview and browser-safe compilers | Runium today | No required account or remote project runtime; quick start | No general Node process, npm lifecycle, native packages or server process | Current browser-native scope |
| Browser-hosted Node-like runtime | WebContainers | More Node tool compatibility without a remote VM | Browser policies, memory, cross-origin isolation and unsupported package/native behavior | Deferred candidate |
| Managed isolated VM | CodeSandbox VM, Codespaces | General OS tools, runtimes and processes | Provider cost, accounts, lifecycle, network controls, isolation and persistent state | Deferred candidate |
| Self-managed IDE backend | Theia | Custom IDE on controlled infrastructure | Backend operations, updates, security and user/workspace lifecycle | Deferred candidate |

These are not interchangeable execution substrates. A proposal must name process isolation, network access, package install behavior, persistence, billing owner, data location, cleanup, and recovery behavior.
