# Runtime and archive security review

Review scope on 2026-12-31 includes provider recommendation commit `0368661` and the large-export implementation while under development. This is a focused code review, not independent penetration testing or production security approval.

## Provider recommendations

The recommendation is advisory. It examines project metadata and cannot authorize execution, start a process or pair the companion. Existing localhost, experimental opt-in, pairing and explicit workspace authorization gates remain responsible for native access. Native processes have the user's OS privileges. The recommendation does not imply a container is installed or that execution is safe.

The initial review found an unbounded manifest parse on each settings render and a misleading Browser recommendation when the manifest was unloaded. The follow-up caps inspection at 1,048,576 characters, memoizes by the file array and reports unknown for unloaded, malformed or oversized manifests. Six focused tests and type checking passed. Untrusted strings remain rendered as text. These were robustness issues, not permission bypasses.

## Large source ZIP

The worker keeps compression off the UI thread, enforces file, entry and byte bounds, validates paths and publishes only after the ZIP closes. Known secret-bearing paths are excluded by existing policy. The browser still retains output chunks in memory and copies project data to the worker, so the process is bounded but not constant-memory or an OS streaming download.

The draft review found unopened files could be exported as empty because the writer received lazy file records. The revised implementation uses revision-checked hydration for workspace exports and rejects any remaining unloaded records. Menu exports use the existing source-loading guard. The writer now rejects colons in any segment and file/ancestor conflicts, with regression tests. The progress dialog states that secret configuration files are excluded. A brief export may complete before that notice is perceived, so an explicit notice when files are actually omitted remains advisable.

A full security acceptance still requires independent review of worker cancellation and memory pressure in supported browsers, archive extraction on target platforms, and verification of the companion's trust boundary. No provider credentials, live inference or hosted execution are enabled by this work.
