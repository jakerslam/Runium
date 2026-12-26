# Native runtime security readiness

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
