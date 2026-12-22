# Remaining closure queue

| Priority | Item | Next step and boundary |
| --- | --- | --- |
| In progress | Final quality candidate verification | Prior release verified the exact `fb03a66` merge SHA. This campaign adds ZIP export, Tailwind source maps, popover dismissal, JS diagnostics and project-import polish; merge and replay the candidate on the production alias. See [campaign closure](quality/campaign-final-quality-closure.md). |
| P3 | ZIP import conflict controls | Replace the generic typed conflict prompt with clear actions for replace, skip and keep both; retain a safe default for existing projects. |
| P1 | Live Vibe Code provider | Verify streaming, model choice, cancellation, retry, acceptance and recovery when an authorized server-side provider key is configured. Fixture coverage remains available. |
| P2 | Physical touch and assistive technology | Exercise resizing, on-screen keyboards, terminal output, dialogs and focus restoration on physical devices and screen readers. Chromium emulation and axe checks cover a narrower scope. |
| P2 | Direct CodePen comparison | Repeat equivalent workflows in an authenticated CodePen account and record task times, interactions and recovery. The editor returned 403 in the fresh browser session. |
| P2 | Long-running and crowded workspaces | Extend memory sampling, prolonged terminal use and unusual nested layouts. Existing targeted resizing and popup tests cover the implemented paths. |
| P2 | Disposable Pages repository | The archived smoke repository could not be deleted with the current GitHub grant. An administrator can remove it. |
| Deferred | Hosted services | Account sync, collaborative editing, social discovery, hosted asset CDN and cross-device preview require separate infrastructure and privacy decisions. |
| Deferred | General execution | Arbitrary Node builds, shell processes and VS Code extension hosting remain outside the browser-native scope. |

See the [authoritative parity matrix](parity/codepen-2.md) and [campaign evidence](quality/campaign-candidate-review.md) for the implemented and reviewed scope.
