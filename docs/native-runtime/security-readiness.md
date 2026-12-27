# Native runtime security readiness

> Campaign closure preserves the production gate and all authorization
> restrictions. See the [formal closure](../quality/local-development-finalization-closure.md).

**Decision: keep production activation closed.** The private experiment runs
ordinary programs with the user's OS permissions. It is not an OS sandbox.

## Implemented safeguards

- Loopback listener, exact local HTTP origin and Host checks, JSON POST,
  one-time random pairing code with expiry and attempt bound, scoped random
  session token with one-hour expiry. Disconnect revokes the session and stops
  owned processes.
- A private user-owned workspace parent, relative path validation, protected
  directory and credential filename exclusions, symlink checks, no-follow file
  opens where available, bounded file and workspace sizes, revision checks,
  atomic replacement and recovery journals.
- Reviewed operation allowlist, explicit install and execution consent,
  disabled package lifecycle scripts, sanitized child environment, bounded
  output and process count, process group termination and operation timeouts.
- Negative coverage lives in experimental/native-runtime tests, including
  credential path rejection and temporary-file cleanup on failed writes.

## Remaining risks and owner decisions

- Same-user filesystem changes can race path checks and rename. No claim of
  race-free confinement is made. Credential filename filtering cannot detect
  secrets embedded in ordinary source.
- Programs and executable configuration retain user filesystem and network
  access. Output redaction is best effort. Package downloads and dependency
  code remain supply-chain risks. Detached descendants can escape process
  groups; OS CPU, memory and network quotas are absent.
- POSIX only; Windows is explicitly rejected. macOS has prior fixture
  evidence; Linux and other filesystems need independent validation.
  Hosted origins, remote access and production activation are disabled.
- Before activation: independent security review of path races, process
  containment and authentication; platform and recovery testing; signed
  distribution and update policy; an owner-approved trust model, incident
  response and explicit activation decision. Consider OS isolation before
  allowing untrusted projects.

## Verification

See [native verification](verification.md) for the trusted full-stack run.
The current macOS trusted fixture replay passed with an installed pnpm 10
executable on PATH. The isolated companion home cannot download Corepack
tools. The replay establishes only the exercised safeguards, not security
certification or production activation.

## Daily driver review

The production gate remains closed. The private companion is explicitly trusted local execution with ordinary OS permissions. No OS sandbox is provided.

| Approach | Security and compatibility | Practical tradeoff |
| --- | --- | --- |
| Trusted local execution with scoped workspace operations | Existing POSIX implementation, limited file API, consent and process groups. Executed code retains account access. | Lowest setup cost and good dependency support. Appropriate only for trusted projects. |
| OS sandbox facilities | Stronger boundaries can restrict filesystem and network access when correctly configured. Platform mechanisms differ. | Requires platform-specific policy, testing and maintenance. Can break tooling and package installation. |
| Containers | Separate filesystem and configurable resource/network limits. Host mounts and container configuration matter. | Extra installation and image management. Useful candidate for opt-in isolation after review. |
| Virtual machines | Stronger kernel boundary with explicit resource allocation. | Highest setup and resource cost, with more complex file synchronization. |

Keep the existing private model while evaluating a separately reviewed container or OS policy. No competing runtime has been activated.

## Lifecycle and synchronization

Overlapping Stop and Disconnect now await the same termination promise. A regression test uses a process that ignores SIGTERM to verify that disconnect waits for forced termination. Process groups cover ordinary descendants, including cleanup after leader exit. Detached descendants can escape, and an uncatchable companion termination can leave processes alive. Restart does not reattach or kill unknown processes. Review surviving processes and retained workspaces manually after a crash.

Synchronization compares browser, baseline and disk content revisions. Writes remain incremental and journaled, with reviewed conflicts and recovery. Review responses now include native contents only for incoming and conflicting files. The full project is still hashed and transmitted for planning, so large projects remain bounded by the 500-file and 24 MiB limits. Binary data URLs are preserved when their source revision matches. Project association is explicit and retained in the private registry.

## Activation decisions

Independent review must cover same-user path races, symlink replacement, process escape and crash recovery, credential exposure, network access, resource exhaustion and best-effort output redaction. The owner must choose a trust model, supported platforms, distribution signing and update policy, incident response and activation criteria. Package scripts and configuration can execute code even with installation lifecycle scripts disabled. Native Git, general language servers and debugging are not enabled. Hosted origins and production activation remain disabled.

The trusted macOS replay and negative tests are recorded in [verification](verification.md). Linux and Windows remain unverified.
