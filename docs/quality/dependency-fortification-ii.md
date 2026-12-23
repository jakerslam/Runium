# Dependency and MCP security review

The baseline audit reported two high and four moderate domutils advisories. Cheerio 1.2.0 pulled domutils 3.2.2 through its parser and selector dependencies. The advisories concern deeply nested or wide documents causing expensive traversal, stack overflow and feed expansion. The patched domutils line is 4.1.0 or newer. Cheerio still requests the 3.x line.

Repository search found no application imports of Cheerio. Removing the unused direct dependency removes its entire transitive path without forcing incompatible major versions. The subsequent pnpm audit reported zero advisories. Regression coverage includes HTML compilation, export and preview through the existing suites. This audit is a point-in-time result.

## MCP boundary review

The companion binds loopback, checks the exact Host and allowed Origin, and requires a random pairing code and bearer session. Pairing codes expire and are single-use. Local credential files use restrictive permissions. Project identity, revision checks, scoped tool permissions, protected paths and credential filtering limit access. Disconnect revokes the session. Restore requires approval. Browser execution remains bounded by the selected development permission.

The protocol and browser tests cover unauthorized origins, path traversal, stale revisions, permission denial, revocation and checkpoint recovery. Secret detection is heuristic and cannot recognize all sensitive content. The browser preview remains sandboxed. No host shell or arbitrary host filesystem access is available through MCP. Browser permissions may block loopback access until explicitly granted. No independent external security audit was available for this campaign.
