# Local development finalization register

This register maps the original finalization requirements to campaign evidence.
The [formal closure](local-development-finalization-closure.md) reconciles
subsequent daily-driver changes and records the final disposition.
The starting release is 0.12.0 at `fa19022`. Evidence in older reports applies
to their stated revisions and scopes. Release and production checks must be
repeated for the merged candidate. The integration and release results are recorded below.

## Storage and repository verification

The browser database now stores project metadata and file bodies separately.
A version upgrade migrates existing records in one transaction. Saves compare
the previous project and write changed bodies only. Concurrent conflicting
project changes are rejected. History stores content-addressed file bodies
and prunes unreferenced bodies when retention removes snapshots. Projects with at least 200 files now load editor bodies on demand.
Project-wide operations can still hydrate all source. Later worker synchronization sends
incremental changes after the initial transfer. Binary bodies still use data URLs.

The [synthetic results](../../benchmarks/finalization-storage/synthetic.json)
cover 100 through 10,000 files and 2 through 250 MiB of repeated source text.
Chromium sampled heap and animation-frame gaps. These samples can miss
synchronous allocations and do not measure editor rendering, actual explorer
latency, or cancellation latency. The browser may compress repetitive text,
so storage usage is not representative of binary assets. The largest workload
completed import, save, reload and edit, with a 768 ms sampled frame gap and
1,630 ms edit save. These results do not establish an interactive performance
guarantee at that size.

[Explorer interaction results](../../benchmarks/finalization-storage/interaction-after.json)
measure actual UI opening, autosave and folder cancellation. Pagination and
indexed lookups reduced the 10,000-file Explorer startup from 11,142 ms to
3,621 ms in single runs. Opening changed from a direct tree click to Quick Open
after pagination, so the 36,723 ms and 15,468 ms observations are not equivalent
operations. The final revision measured 8,170 ms for Explorer, 16,493 ms for
Quick Open, 17,243 ms for edit and autosave, and 2,016 ms for cancellation at
10,000 files. These runs included concurrent verification and local development
server overhead. Interactive targets remain unmet at this size. The current
workspace eagerly hydrates and analyzes the project in browser memory. A lazy
file model and incremental language-service synchronization require a separate
architecture change before this size can be certified for daily use.
[Runium UI replay](../../benchmarks/finalization-storage/runium-ui.json)
imported the tracked tree and verified an edit after reload.

The [repository replay](../../benchmarks/finalization-storage/repositories.json)
and [Lycium replay](../../benchmarks/finalization-storage/lycium.json) verify
tracked regular file bytes, edit persistence and reload through the browser
APIs. Runium, PsychMap, Namespace Analyzer, Market Demand Analyzer, Quark-LM
and Lycium passed. Generated directories and sensitive configurations are
excluded. HexLand has 4,758 tracked files and 793,856,485 bytes, beyond the
256 MiB retained limit. Its full import remains incomplete. The replay does
not execute imported code or certify every project workflow.

Run the storage and repository checks against a Vite development server with
`node scripts/verify-project-storage.mjs` and
`node scripts/verify-repository-storage.mjs name=directory`.
The storage check verifies migration, one-body writes, conflict rejection,
history restoration and deletion. The import UI supports cancellation before
commit. Archive extraction is bounded and validates paths before accepting
entries. Folder reads use bounded batches.

## Requirement register

| Section | Status and evidence |
| --- | --- |
| 1 Mission | Scoped local workspace remains the objective. See the open items below. |
| 2 Baseline | Verified release baseline above and [prior finalization](local-development-finalization.md). |
| 3 Reports | Consolidated here with the [replacement blockers](workspace-replacement-blockers.md). |
| 4 JS and TS | Existing project worker and cross-file tests cover supported intelligence. See [local parity](../parity/local-parity-closure-report.md). |
| 5 Configuration | JS and TS configuration and aliases covered by worker tests. Native project builds remain outside browser analysis. |
| 6 Other languages | Supported syntax and diagnostics vary by language. See [browser ceiling](../parity/browser-native-ceiling.md). Full native language servers remain gated. |
| 7 Navigation | Session history and position handling covered by workbench tests and [prior verification](local-development-finalization.md). |
| 8 Git | Browser history, comparisons and conflict review are supported within the documented subset. Guarded text hunk staging is supported; blame remains outside the browser subset. See [Git workflows](../parity/git-github.md). |
| 9 Git CLI | Supported terminal commands share browser Git services. Native shell and hooks remain gated. See [CLI matrix](../parity/terminal-cli-matrix.md). |
| 10 Git dogfood | [Live GitHub replay](../../benchmarks/finalization-storage/git-remote.json) verified clone, branch, commit, fetch, pull, push and conflict resolution. The test branch was removed. The repository was public. |
| 11 Debugging | Browser JavaScript stepping is scoped to actual browser execution. See [browser ceiling](../parity/browser-native-ceiling.md). |
| 12 Debug adapters | Native debugging is gated and requires an authorized adapter. |
| 13 Tests | Browser discovery and execution have existing acceptance coverage. Arbitrary native runners remain gated. |
| 14 Imports | Larger bounded archives, files, lockfiles and binary preservation supported. HexLand exceeds the cap. |
| 15 Storage | Separate bodies and history deduplication verified. Studio loads selected file bodies on demand for 200+ files; project-wide operations can still hydrate all source. |
| 16 Benchmarks | Five target sizes measured in the synthetic results above. [UI measurements](../../benchmarks/finalization-storage/interaction-after.json) show remaining large-project latency. |
| 17 Repositories | Six tracked repository replays passed. HexLand exceeds the retained limit. See replay files above. |
| 18 Vibe audit | [Vibe completion](vibe-code-completion.md) and [visual fidelity](vibe-visual-craftsmanship-siege.md) record existing functionality. |
| 19 Live provider | Local Ollama qwen3.5:4b returned a response and an accepted proposal in an isolated browser. qwen2.5:0.5b returned an invalid edit. Hosted inference needs authorized credentials. |
| 20 Agent interaction | Existing Vibe visual and interaction tests cover task navigation, review and attachment controls. |
| 21 Isolation | Revision-aware proposals exist. Concurrent isolated agent worktrees and automatic integration remain deferred. |
| 22 Collaboration | [Collaboration architecture](../architecture/collaboration-readiness.md) preserves identity, provenance and authorization boundaries. |
| 23 Native maturity | [Native verification](../native-runtime/verification.md) records trusted fixture coverage. Production activation remains closed. |
| 24 Local workflows | [Trusted native replay](../native-runtime/evidence/results.json) passed install, preview, hot reload, sync, test, build, restart, cleanup and reopen on macOS. The installed pnpm executable was supplied on PATH because the isolated companion home cannot download Corepack tools. Other platforms remain unverified. |
| 25 Native security | [Security readiness](../native-runtime/security-readiness.md) records safeguards and remaining races, process containment and secret risks. |
| 26 Native activation | Deferred pending independent security review and owner approval. |
| 27 Provider contracts | [Provider audit](../architecture/development-providers.md) and [cloud readiness](../architecture/cloud-runtime-readiness.md) identify actual contracts. |
| 28 Interchangeability | Partial. Browser and authorized native providers expose different capabilities. Universal interchangeability is unverified. |
| 29 Cloud | [Cloud readiness](../architecture/cloud-runtime-readiness.md) records future authentication, isolation and lifecycle requirements. Hosted execution is excluded. |
| 30 Design | [Product identity](../product-identity-assessment.md) and [visual evidence](evidence/finalization-storage/) cover current surfaces. |
| 31 View switching | Existing continuity tests cover shared project state. [Performance](campaign-performance.md) records interaction measurements. |
| 32 Adaptive views | Existing responsive layouts and dockable panels are covered by browser tests. Physical device review remains external. |
| 33 Baselines | [Synthetic storage measurements](../../benchmarks/finalization-storage/synthetic.json) and [performance report](campaign-performance.md). |
| 34 Bottlenecks | Reduced file-body write amplification and avoided whole-project history serialization. On-demand editor loading reduces initial hydration for large projects. Worker deltas avoid repeat full transfers; project-wide operations can still hydrate all source. |
| 35 Targets | The 250 MiB stress run exceeded interactive frame targets. On-demand editor bodies and incremental worker deltas are supported. Further project-wide hydration and synchronization improvements transfer to Daily Driver Readiness. Large-project interactive targets remain unmet. |
| 36 Green baseline | Unit, typecheck, health and production build checks passed locally. A focused production browser run passed 24 tests. The integrated PR and release browser, package, visual and validation checks passed. |
| 37 Protection | Classic main protection returned HTTP 404 with “Branch not protected”. The visible ruleset list was empty. Administration changes require owner approval. See the exact settings in the protection guide. See [protection guidance](repository-protection.md). |
| 38 Release | [PR #199](https://github.com/jakerslam/Runium/pull/199) merged at `156099b`. The [version and release workflow](https://github.com/jakerslam/Runium/actions/runs/52019661381) passed and published [v0.13.1](https://github.com/jakerslam/Runium/releases/tag/v0.13.1) at `8561ac9`. The full browser suite, package and semantic release jobs passed. |
| 39 Deployment | Vercel reported success for release commit `8561ac9`. The [release replay](../../benchmarks/finalization-storage/production-release.json) passed on the release alias with workspace and API HTTP 200, all three views, preview and edit persistence after reload. [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/52021973982) is tracked separately. |
| 40 Runium through Runium | Full tracked source imported and edited through browser APIs. This does not certify native build or deployment from the workspace. |
| 41 Replacement blockers | Project-wide hydration, native execution, hosted providers and independent review remain open under the successor ownership in the formal closure. |
| 42 Sustained sessions | Existing [interaction performance](campaign-performance.md) provides bounded tests. Physical prolonged sessions remain unverified. |
| 43 Independent review | [Private beta guide](../getting-started/private-beta.md) supports reviewers. Independent feedback is still required. |
| 44 Beta gate | Conditional for supported browser workflows. No broad readiness claim until release, production and independent review gates pass. |
| 45 Priorities | Security and data integrity remain first. This change addresses the measured storage blocker. |
| 46 Coordination | Check active PRs and avoid overlapping ownership. Integration is subject to repository checks. |
| 47 Standards | Conventional commits, file-size ratchet, local-first storage and release checks remain in force. |
| 48 Exclusions | No new product views, hosted compute, unrestricted agents, billing or extension host added. |
| 49 Autonomy | Routine fixes and verification proceed independently. Native activation and administration changes require owner decisions. |
| 50 Deliverables | This register links the available evidence. PR #199 and release v0.13.1 are integrated and verified as described above. The private-beta decision remains conditional. |
| 51 Stop condition | Supported local workflows and the integrated release are verified within the stated limits. Large-project interactive performance requires the deferred architecture work in section 35. Native activation, hosted execution, physical accessibility and independent review remain explicitly gated or externally blocked. Merge and production verification are tracked in sections 38–39. |
