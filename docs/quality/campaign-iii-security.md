# Campaign III dependency check

The baseline claim of zero advisories did not match the current lockfile audit. `pnpm audit` reported two high and four moderate domutils advisories via Cheerio 1.2.0, htmlparser2 and selector dependencies. The issues include expensive traversal, stack overflow and feed expansion. See [the high traversal advisory](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) and [feed advisory](https://github.com/advisories/GHSA-67qx-9g9r-35qr).

The earlier removal attempt broke the MJML browser build because it uses Cheerio. The installed Cheerio dependency requests domutils 3.x. Forcing 4.x would cross a major version boundary. This campaign leaves the dependency graph unchanged and records the outstanding risk. Review upstream compatible updates and rerun HTML compilation, export and preview tests before removal or replacement.

MCP source exports and symbol queries operate on filtered project files with bounded size. Secret detection is heuristic. Loopback authentication, origin checks, revision safeguards and approval requirements remain in place. The local protocol check covers denied paths, permissions, revocation, source export, symbols and workflow execution. This review does not establish the absence of other vulnerabilities.
