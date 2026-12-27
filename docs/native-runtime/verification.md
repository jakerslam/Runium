# Native Runtime I verification

## Status

The native provider is a private POSIX experiment. Hosted and production builds cannot enable it. Public activation requires explicit owner security approval and the remaining reviews in [architecture](architecture.md). No Runium-operated compute was added.

## Reproduce locally

Use a trusted disposable fixture, Node 24 with built-in SQLite, and pnpm. Native programs have the permissions of the current OS account. Review the fixture and its lockfile before authorizing execution.

1. Start Studio with `VITE_NATIVE_RUNTIME_EXPERIMENT=true npm run dev -- --host 127.0.0.1 --port 5192 --strictPort`.
2. Create a new private directory with mode 0700 outside the repository. Start `node experimental/native-runtime/server.mjs --experimental --root PRIVATE_DIRECTORY --origin http://127.0.0.1:5192`.
3. In Project settings, select Native and enter the one-time code printed by the companion. Authorize the new workspace, then review and confirm installation. Import the reference fixture ZIP before authorizing it.
4. Review full-stack development to start the backend and Vite after health checks. The settings and Terminal or Build Output panels show owned process output. Stop or disconnect to terminate owned processes.

The companion retains workspace and recovery copies under the private parent. Disconnect stops processes and revokes the token. Remove retained files manually only after reviewing them. The companion keeps workspace associations in memory, so restarting it requires a new workspace or manual recovery of retained source.

For the automated local Studio session, start Studio as above and run `node scripts/native-runtime-dogfood.mjs` from the repository root. The harness uses an isolated browser and temporary private directory, imports the fixture through Studio, and removes its disposable files afterward. It needs Playwright Chromium and permission to install the fixture dependencies. It writes the evidence files under `docs/native-runtime/evidence`.

## Observed results

On macOS arm64 with Node 24.22.1 and pnpm 11.25.0, the Studio session installed the locked dependencies, started the Express API and Vite, created, edited and completed a task, changed frontend source and observed hot reload, and synchronized an external CSS change. It edited the backend in Studio, ran Vitest and the production build, then stopped and restarted both processes. The task persisted in SQLite and the changed health endpoint responded after restart. Disconnect closed both observed listening endpoints. The browser project reopened from local storage.

See [screenshot](evidence/native-preview.png) and [actual process output and timings](evidence/results.json). Measurements are one local run, with a warm package store and UI polling included. The main-frame JavaScript heap sample excludes other browser processes. Listener RSS covers only the two listening processes, not every descendant. CPU times are cumulative samples. Endpoint closure is a connectivity check; the process-group test separately checks a spawned descendant. Browser-native preview and native full-stack execution do different work, so these timings do not establish a speed comparison.

The read-only production-origin probe `node scripts/native-runtime-origin-probe.mjs` returned HTTP 200 from the public site. Chromium denied loopback access without permission and allowed the isolated read-only probe after permission was granted. This does not validate a hosted native session or embedded production preview. The native service still rejects hosted origins.

## Friction and replay

The first import flattened source directories and discarded lockfiles. Lockfile projects now retain their original paths without running code, with import regression coverage. The second pass exposed the effort of launching separate processes and manually synchronizing each edit. The reviewed full-stack workflow now waits for backend health, and optional debounced synchronization handles browser writes. External changes, conflicts and deletions still require review. The replay exercises both paths and backend restart.

## Acceptance answers

1. **Local full stack:** Yes for the trusted React, Express and SQLite fixture in the private local experiment.
2. **Dependencies in Studio:** Yes after companion setup, for supported npm or pnpm lockfiles. Lifecycle scripts are disabled. Packages needing build scripts require external handling.
3. **Preview and hot reload:** Verified in local Chromium with Vite, manual sync and opt-in debounced sync. Production embedding remains unverified.
4. **Synchronization:** Revision checks, explicit conflict choices, atomic file replacement and recovery copies protect source. A multi-file sync can partially complete; recovery copies are source-only and exclude databases and generated files.
5. **Cleanup:** Owned POSIX process groups were stopped and the reference listeners closed. Tests cover a descendant and a port conflict. Deliberately detached descendants can escape cleanup.
6. **External tools:** Companion startup, initial tool installation, pairing code retrieval and recovery of retained files require local tools. Native Git operations, interactive shells, arbitrary scripts, and browser test orchestration remain outside Studio.
7. **Self-hosting:** Feasibility review found 829 tracked files in this checkout, above the 500-file workspace limit. Runium's development script also differs from the supported exact Vite command. No self-hosting execution or publication was attempted.
8. **Future cloud:** Add a separately authenticated provider with remote workspace revisions, asynchronous events, reconnect semantics, quotas and preview access controls. No cloud infrastructure is implemented.
9. **General availability:** Obtain owner security approval, independent review of races and isolation, broader platform and cleanup tests, production-origin permission and preview validation, and a reviewed distribution and trust model.

## Remaining security limitations

Native execution is not an OS sandbox. Reviewed package scripts and executable configuration can access the user's files and network. Installation can download packages. Output redaction is best effort. Path checks cannot eliminate same-user filesystem races. Process groups do not contain deliberately detached descendants. The process service has bounded output and concurrency but lacks OS-enforced CPU and memory quotas. Pairing and capability grants are independent of MCP and Local AI. The hosted gate remains closed.

## Daily driver replay

The trusted macOS arm64 fixture passed again using Node 24.22.1 and pnpm 11.25.0. The isolated Studio replay covered installation, CRUD, preview, manual and automatic hot reload, external changes, backend edits, tests, build, restart, persistence, endpoint cleanup and browser reopening. See the [concise results](evidence/daily-driver-results.json) and [preview](evidence/daily-driver-preview.png). The native suite passed 14 tests across four files, including overlapping termination, traversal, symlink, authorization, conflict and recovery coverage.

The harness accepts `RUNIUM_STUDIO_ORIGIN` and `RUNIUM_NATIVE_EVIDENCE_DIR` to support isolated instances. Create the output directory before running. For concurrent checkouts, use a separate Vite cache directory. Measurements are local observations with network and UI polling overhead. Linux and Windows were not tested.
