# Local MCP security review

## Boundary

The companion binds only to IPv4 loopback. It checks the exact Host header, permits explicit origins, requires JSON POST requests and authenticates local registration with a random admin secret stored in a user-only session file. Each stdio client receives a separate credential and must be granted access in the browser before invoking tools. The admin secret cannot invoke tools. Pairing uses a one-use random code, expires after ten minutes, and binds a short-lived browser token to the origin and project. Browser tokens stay in memory. The agent never receives the browser token. Disconnect revokes the session and rejects pending requests. Individual revocation closes only the selected client workspace and rejects its pending requests. Client names are self-reported.

The browser revalidates tool schemas and permissions, rejects protected and traversing paths, binds proposals to a project revision, and saves a checkpoint before replacing project state. A restoration requires explicit approval. The companion limits request size, concurrent requests, pairing attempts and operation duration. Source text and tool outputs are untrusted.

## Threats and limits

* Malicious websites cannot read responses without an allowed origin or pair without the secret code. Exact Host checks reduce DNS rebinding exposure. GitHub Pages shares an origin with other repositories, so users must verify the page before entering a code.
* Local processes running as the same OS user can read the session file and act as an MCP client. This design does not protect against a compromised local account or malicious browser extensions.
* File-name and content heuristics reduce accidental credential disclosure. They cannot detect arbitrary secrets embedded in source. Do not pair sensitive projects with untrusted agents.
* Browser execution is subject to the existing Runium compiler, test and preview isolation. Development permissions can cause dependency requests. There is no host shell tool.
* A tab refresh or process restart requires a new pairing. A stopped browser cannot execute requests. Only one workspace is paired at a time.
* The loopback bridge is a local pilot. Cross-browser HTTPS loopback permission behavior requires separate real-origin verification. The bridge has no independent external security audit.

## Architecture selection

The companion was selected for a small local installation and standard stdio client support. An extension with native messaging offers stronger browser integration but requires extension distribution and OS registration. A desktop companion adds packaging and maintenance. Direct filesystem interoperability avoids browser network restrictions but cannot safely represent unsaved browser state without a synchronization protocol. Hosted relays require authentication and operational infrastructure and are outside this milestone. Browser loopback access remains subject to browser permission policies.

## Dependency audit

The production dependency audit reported two high and four moderate advisories in `domutils` through the existing `cheerio` dependency. The same six advisories were present on the upstream baseline. The MCP SDK introduced no new advisories in the comparison. These existing findings remain open and should be addressed in a separate dependency update with parser compatibility testing.

See [independent agent connections](../github-agent-integrations/agent-sessions.md) for grants, limits, revocation and replay instructions.
