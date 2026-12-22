# Remaining closure queue

| Priority | Item | Next step and boundary |
| --- | --- | --- |
| In progress | Final quality candidate verification | PR #29 merge `7d21fa8` is live on production; Stop Preview, Tailwind, ZIP export and Project Options replays passed. PR #30's import conflict and Python starter workflows need exact production replay. See [campaign closure](quality/campaign-final-quality-closure.md). |
| Complete in PR #30 candidate | ZIP import conflict controls | Path-specific replace, skip, and keep-both decisions; safe cancel; opt-in apply-to-remaining. Unit and browser acceptance cover mixed and batch choices. Replay on production after merge. |
| Complete in PR #30 candidate | Runnable Python starter | New projects now use actual source line breaks. Verify first-run output on production after merge. |
| P1 | Live Vibe Code provider | Verify streaming, model choice, cancellation, retry, acceptance and recovery when an authorized server-side provider key is configured. Fixture coverage remains available. |
| P2 | Physical touch and assistive technology | Exercise resizing, on-screen keyboards, terminal output, dialogs and focus restoration on physical devices and screen readers. Chromium emulation and axe checks cover a narrower scope. |
| P2 | Direct CodePen comparison | Repeat equivalent workflows in an authenticated CodePen account and record task times, interactions and recovery. The editor returned 403 in the fresh browser session. |
| P2 | Long-running and crowded workspaces | Extend memory sampling, prolonged terminal use and unusual nested layouts. Existing targeted resizing and popup tests cover the implemented paths. |
| P2 | Disposable Pages repository | The archived smoke repository could not be deleted with the current GitHub grant. An administrator can remove it. |
| Deferred | Hosted services | Account sync, collaborative editing, social discovery, hosted asset CDN and cross-device preview require separate infrastructure and privacy decisions. |
| Deferred | General execution | Arbitrary Node builds, shell processes and VS Code extension hosting remain outside the browser-native scope. |

See the [authoritative parity matrix](parity/codepen-2.md) and [campaign evidence](quality/campaign-candidate-review.md) for the implemented and reviewed scope.
