# View expansion readiness

## Decision

**Not ready** for public expansion yet. The supported workflows have substantial
automated coverage, but the owner-accessible development instance is behind
main at the initial audit, and large-project interaction latency misses the
aspirational warm-open target. The stable release and Pages deployment passed;
Vercel still serves the preceding application-equivalent commit. Independent onboarding and visual
acceptance remain outstanding. No fourth view is implemented.

| Criterion | Assessment | Evidence and boundary |
| --- | --- | --- |
| Home and Library | Ready within documented supported scope | Project-home/lifecycle tests, screenshots and backup round trip. |
| Simple Dev | Ready within documented supported scope | Preview, editing, resize and persistence tests; browser runtime limits apply. |
| Pro Dev | Ready within documented supported scope | Workbench navigation, terminal and activity theme tests; native execution remains gated. |
| Vibe Code | Requires owner visual acceptance | Rendered conversation and proposal evidence uses a deterministic provider. Live model quality remains unverified. |
| Connections | Ready within documented supported scope | Setup, pairing, failure and authorization tests use fixtures. External clients and live providers need their own credentials. |
| Git | Requires independent validation | Local Git tests pass. Live GitHub tests require a disposable authorized branch and token. |
| Settings | Ready within documented supported scope | Settings and theme persistence tests; application identity visible in About. |
| Light mode | Requires owner visual acceptance | Paired screenshots and automated accessibility checks. |
| Dark mode | Requires owner visual acceptance | Paired screenshots and theme checks. |
| Cross-view continuity | Ready within documented supported scope | Shared source, selection, scroll and preview tests. |
| Performance | Requires engineering correction | Synthetic 10,000-file open measured 1,308 ms; warm target is about 150 ms. See benchmark limitations in the campaign report. |
| Data integrity | Ready within documented supported scope | Autosave, concurrent-tab conflict, lazy hydration and restore tests. |
| Security | Ready within documented supported scope | Existing authorization checks and private inbox restrictions; no native execution expansion. |
| Release engineering | Ready within documented supported scope | Version 0.15.0 published and Pages deployed at its release SHA. Vercel serves the preceding application-equivalent commit after a rate limit. |
| Onboarding | Requires independent validation | Fresh Chromium workflow exercised; no independent reviewer participated. |
| Daily dogfood | Ready within documented supported scope | Full tracked-source import and bounded guide edit through Runium; Git commit and push use external tooling. |
| Future integration | Ready within documented supported scope | [View integration map](../architecture/view-integration.md). |

## Integrated release review

The [integrated fortification report](integrated-release-fortification.md) records
corrections to shared resize hit targets and updated Explorer and Vibe workflow
coverage. Independent review exercised pointer resizing, source import and export,
and two MCP clients. Visual Dev foundation tests remain development only;
architecture readiness does not authorize public activation. Hosted Pro Dev
smoke passed on both Pages and Vercel at their respective recorded identities.
Live external agent access and a clean Vercel release identity remain open.

## Database Studio preparation

[Lycium's database runtime](https://github.com/protheuslabs/Lycium/blob/main/docs/architecture/database-runtime.md)
uses a PGlite PostgreSQL worker with per-project IndexedDB storage, a separate
project/query-tab repository, and a DuckDB analytical scratchpad. Its
[Studio implementation](https://github.com/protheuslabs/Lycium/blob/main/docs/tools/metadata/database-studio.md)
includes SQL editing, schema inspection, primary-key-limited row editing,
transactional DDL preview, relationship diagrams and backup/restore to a new
project. The runtime exposes engine capabilities, execution and schema snapshots.

Investigate independently reusable runtime contracts and schema-model tests
first. A future integration could adapt the SQL editor to Runium's existing
editor and use the shared project and theme conventions. Review upstream
licensing, bundle size, worker isolation, storage quotas, backup portability,
concurrent writers and SQL execution authorization before adopting any code.
Remote database connections and privileged agent SQL would need separate
security design. Lycium's UI and storage should not become mandatory dependencies.
No Database Studio implementation or public registration is authorized here.

## Visual Dev preparation

[Visual Dev foundations](visual-dev-foundations.md) establishes a hidden
HTML/CSS slice. Architecture preparation is in place; deterministic editing is
limited to explicit static source targets. Complete interface, React/JSX,
framework adapter and public launch readiness remain unapproved. The view is
not registered in navigation.
