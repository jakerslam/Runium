# Native Runtime I

## Release status

Native execution is experimental and disabled in hosted and production builds. The experimental companion is outside the distributed MCP package. An explicit owner security review and approval are required before public activation. Browser projects remain installation-free.

## Authority

The browser remains authoritative for existing projects. An explicitly authorized experimental session creates a fresh, private native workspace under a user-selected parent. No existing directory is overwritten. A baseline of content hashes supports three-way comparison between the last synchronized state, browser files and native files. Incoming changes require review before updating the browser. Conflicts preserve both versions. Deletion and rename are treated as changes requiring review. Reopening requires reauthorization.

Files are bounded, relative and checked for protected paths and symlinks. Binary assets use the project's data URL representation. Native project directories are not OS sandboxes. Code executed by a user can access resources available to that OS account.

## Provider boundaries

The development provider reports capabilities and status. The native adapter additionally owns workspace revisions, named operations, output, cancellation and preview metadata. MCP and Local AI grants are independent of native authorization. A future remote provider can use opaque workspace and operation IDs, asynchronous events and revision checks, with its own authentication, reconnect and quota policies. No cloud service is implemented.

The private companion uses loopback HTTP, exact local development origins, host validation, expiring pairing and project-scoped sessions. It is excluded from the published companion bundle. The hosted UI cannot enable native operations.

## Threat model and review gate

| Threat | Mitigation and residual risk |
| --- | --- |
| Malicious repositories and dependencies | Import never executes code. Installation and each named script require separate approval. Installation disables lifecycle scripts. Explicit scripts can still execute arbitrary code as the OS user. Dependencies and configuration remain executable. |
| Command injection | Fixed executable and argument lists, no shell interpolation in the companion. Package-manager scripts themselves use the package manager's shell. Review the exact script and project revision before running. |
| Traversal and symlinks | Reject protected paths and symlinks, canonicalize the private root, use no-follow opens and atomic replacement. Node path APIs cannot eliminate parent-directory TOCTOU races. A same-user attacker can race or modify the workspace. |
| Cross-project access | One project per expiring session, random workspace directories, no browser-supplied host paths after authorization. |
| Origin attacks and rebinding | Bind to loopback, validate exact Host and Origin, require a random bearer token and single-use pairing. Same-origin compromise or stolen tokens remain risks. |
| Credentials and prompts | Omit protected files and strip inherited environment variables. Secrets embedded in ordinary source and child output can still leak. Native code has the OS user's permissions. |
| Process persistence and exhaustion | Track owned process groups, limit output, time and concurrency, stop groups on revocation and shutdown. Deliberately detached descendants can escape group cleanup. |
| Preview | Bind supported Vite previews to loopback and use a distinct origin with iframe restrictions. Malicious applications can still access local network resources. Never expose a generic proxy. |
| Agent escalation | Native service is independent of MCP and Local AI. No native tools are registered with MCP. Human confirmation is required for every operation. |

Review is pending explicit owner approval. Required before public activation are independent threat review, race and isolation testing, cleanup testing, production-origin permission testing and clear trust disclosures. See [Node filesystem](https://nodejs.org/api/fs.html), [Node child processes](https://nodejs.org/api/child_process.html) and [npm ci](https://docs.npmjs.com/cli/commands/npm-ci/).
