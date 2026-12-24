# Companion connectivity assessment

## Baseline and measured replay

The 0.4.0 flow required a Node 24 installation, a private tarball, a foreground server, a second terminal for a one-use code, browser port/code entry, workspace authorization, and a separate grant per client. The 0.5.0 flow discovers the known loopback endpoint and requests an explicit terminal approval. It retains manual pairing for noninteractive companions and browser failures.

A disposable Playwright Chromium replay on this Mac measured the following. The manual column uses the fallback in the new interface to exercise the old protocol. Times include page loading and automation, and exclude installation, provider work and human response time. Each result is one run, so the timings are illustrative.

| Interaction | Manual replay | Local approval replay |
|---|---:|---:|
| Start and pairing commands | 2 | 1 |
| Browser clicks | 4 | 3 |
| Pairing-code entries | 1 | 0 |
| Local approval confirmations | 0 | 1 |
| Browser time to paired | 10,908 ms | 4,597 ms |

The historical UI lacked the extra Manual pairing disclosure, so its equivalent default-port path had three clicks. The automated replay counted the new fallback disclosure. Both paths still require individual agent approval. Installation and provider login were outside the timed interval. Reproduce on Unix with a free port 43127, the built package and the dev server on localhost:5174 using `python3 scripts/companion-interactions.py`. The script supplies an explicit simulated terminal response for the disposable test.

## Pairing tournament

| Approach | Security and compatibility | Decision |
|---|---|---|
| Manual code | Existing one-use secret, broad fallback, two terminals | Retain for recovery |
| Companion opens browser | Requires launch handling and browser handoff, with additional URL and consent concerns | Defer |
| Browser requests local approval | Reuses foreground terminal, no code copying, explicit local consent, requires browser loopback access | Selected |

The browser creates a random 256-bit request secret in memory. The companion binds the request to the allowed origin, project ID, permission ceiling, random instance ID and a two-minute expiry. The terminal displays the origin, project and ceiling. Only the matching origin and secret can claim the approved result once. Cancellation and expiry discard the request. No reusable credentials appear in URLs or logs. A discovery response is an untrusted candidate and conveys no authorization.

## Browser matrix

Actual Playwright engines on macOS were tested against a disposable companion from local HTTP and the deployed HTTPS origin. Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 all reached discovery from local HTTP. From https://runium.vercel.app, unattended Chromium reported loopback permission denied, then succeeded with an explicit browser-test permission grant. Firefox timed out and WebKit reported an access-control failure. These runs do not establish interactive Safari or Firefox permission behavior. The deployed application was the existing production build, and the test invoked the discovery endpoint directly. Browser site settings and enterprise policy can affect results. Manual pairing still needs loopback access; a browser block must be resolved through its normal permission controls.

Run `node scripts/companion-browser-matrix.mjs` with the three Playwright engines installed. Official references include [Chrome local network access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access), [Firefox permissions](https://support.mozilla.org/en-US/kb/control-personal-device-local-network-permissions-firefox), and [WebKit local network access work](https://bugs.webkit.org/show_bug.cgi?id=326145).

## Trust and authorization

The server binds to 127.0.0.1 and validates Host and an explicit origin allowlist. Discovery returns service, protocol, version, instance ID and capability names. It never returns projects, grants or credentials. Requests and polling are bounded. The local terminal is the trusted approval channel. An allowed website can request a prompt, so users must check the origin and project before approving. A compromised allowed origin or local machine remains a risk. A forged loopback service can imitate discovery. Discovery is therefore informational, and the user must independently verify the local prompt.

The existing privileged administration secret and manual code remain in the local session file with owner-only creation permissions. Browser workspace tokens live in memory and expire after one hour. The browser stores only existing UI preferences. There is no trusted-browser credential or automatic grant persistence. Project changes and disconnect revoke the session. Independent agent tokens and permission grants remain in memory and can be revoked individually. A fresh workspace approval never grants an agent access. After abrupt closure the previous heartbeat can remain active for 15 seconds. Reconnection then requires a fresh approval.

Browser-bound keys and rotating credentials could reduce approval frequency but would require secure companion storage, explicit expiry, revocation and recovery. Same-origin malicious JavaScript could still use browser keys. Fresh local approval avoids adding that persistence boundary. No grants carry across projects or companion restarts.

## Agents and recovery

Two real Codex sessions each completed five read-only workspace queries after independent grants in a disposable browser project. The live replay uses authenticated provider requests and may incur charges. The Claude Code attempt failed with an authentication error despite its local login status. Configuration detection alone cannot establish a working provider login. Run the opt-in `RUNIUM_LIVE_AGENT_REPLAY=1 node scripts/companion-live-agent-replay.mjs` with the dev server on localhost:5174 to repeat. Automated security tests cover independent grants, revocation, invalid codes, origin rejection and request scoping. The packaged Unix PTY replay covers single-use approval, origin binding and authenticated shutdown.

A detached process is available only by explicit command and uses manual pairing. No login service is installed. User-level launch agents, Windows startup tasks and systemd user units would require separate installation, disable and uninstall controls. The measured flow did not justify adding persistent startup. A stopped service, blocked permission and invalid response can look identical to browser fetch. Check the local process and browser permission, then retry. Use status and doctor for uncertain state or port conflicts. Never clear browser storage as a routine recovery step.

## Distribution decision

| Option | Assessment |
|---|---|
| Versioned GitHub artifact | Current private tarball and checksum reuse existing infrastructure. Review the revision and source before installation. Immutable releases can add attestations after owner approval. |
| npm | Familiar updates and install commands, but requires verified namespace ownership, publication authorization and provenance. No package was published. |
| Standalone executable | Node single executable applications can bundle a runtime. Platform builds, signing, notarization, update integrity and uninstall still need a release pipeline. |
| Desktop installer | Tauri and Electron can provide local approval and lifecycle UI. Both add platform packaging and signing obligations. A native shell or platform utilities add cross-platform maintenance. |

The Node CLI meets the measured need. A desktop utility could offer a trusted approval window for background operation, but the current measurement does not justify its distribution and maintenance burden. No protocol handler was registered. A future handler needs OS-controlled registration, launch consent, strict parsing and no reusable credentials or automatic grants.

The private package is built locally and includes third-party notices and a checksum. Owner actions remain for public package ownership, signing certificates, macOS notarization, Windows signing and reputation, release attestations, update verification and distribution authorization. No unsigned installer is presented as trusted. References include [Node single executable applications](https://nodejs.org/api/single-executable-applications.html), [GitHub immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases), [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/), [Tauri distribution](https://v2.tauri.app/distribute/) and [Electron code signing](https://www.electronjs.org/docs/latest/tutorial/code-signing).

## Answers

1. Running companions can be detected where browser loopback permission allows. Installation alone cannot be detected.
2. Ordinary default-port connections need no port entry.
3. Foreground terminal approval eliminates code copying. Detached operation uses the manual fallback.
4. Returning users can reconnect with fresh approval and no reinstall or configuration.
5. After installation, one foreground startup command is needed when stopped, or zero when already running.
6. Explicit detached startup works without an open terminal. It does not start at login.
7. Multiple agents retain independent grants.
8. Individual access can be revoked immediately in AI Connections.
9. The local session file stores administration and one-use pairing information. Browser workspace credentials and agent grants remain in memory.
10. Check browser site permissions and retry detection. A blocked browser must allow loopback before either pairing method can work.
11. The current package requires Node 24. A standalone artifact remains a future distribution option.
12. The measured reduction does not yet justify a desktop utility.

## Returning browser replay

A page-exit keepalive request now releases the workspace and its agent grants on a normal reload or close. A fresh approval is still required. If the request fails, the companion expires the old heartbeat after 15 seconds. The interface explains how to recover when another workspace remains connected.

Three disposable Chromium reload replays measured release at 21, 19 and 35 ms, and fresh manual reconnection at 1,055, 1,053 and 715 ms from reload. These automated timings exclude human response time. Each replay verified the old token was rejected and the same companion accepted a fresh pairing.
