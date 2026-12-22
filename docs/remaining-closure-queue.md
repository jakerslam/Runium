# Remaining closure queue

| Priority | Item | Next step and boundary |
| --- | --- | --- |
| Complete | Final quality release verification | PRs #26–#31 are merged. Main merge `080cec3` is live on Vercel and Pages; main release, production critical-workflow replays, and deployment checks passed. See [campaign closure](quality/campaign-final-quality-closure.md). |
| Complete | Current release baseline | PR #33 merged as `917d5a8`; main release, Pages and Vercel checks passed. The Vibe workflow remains fixture-verified, with authorized live-provider verification open. |
| Complete | ZIP import conflict controls | Path-specific replace, skip, and keep-both decisions; safe cancel; opt-in apply-to-remaining. Main CI and production replay passed. |
| Complete | Runnable Python starter | New projects use actual source line breaks; the unedited starter passed in the production runtime/curriculum suite. |
| Complete | Accessible project rename | PR #31 renamed through the Runium dialog; the production replay confirmed the accessible field and no browser prompt. |
| P1 | Website Starter and sitemap lifecycle | Audit candidate provides an optional Website Starter, confirmed-HTTPS sitemap generation and static-file preservation through source/build export and Pages publication. Merge and replay the exact candidate on production before closure. |
| P1 | Live Vibe Code provider | Verify streaming, model choice, cancellation, retry, acceptance and recovery when an authorized server-side provider key is configured. Fixture coverage remains available. |
| P2 | Physical touch and assistive technology | Exercise resizing, on-screen keyboards, terminal output, dialogs and focus restoration on physical devices and screen readers. Chromium emulation and axe checks cover a narrower scope. |
| P2 | Direct CodePen comparison | Repeat equivalent workflows in an authenticated CodePen account and record task times, interactions and recovery. The editor returned 403 in the fresh browser session. |
| P2 | Long-running and crowded workspaces | Extend memory sampling, prolonged terminal use and unusual nested layouts. Existing targeted resizing and popup tests cover the implemented paths. |
| P2 | Disposable Pages repository | The archived smoke repository could not be deleted with the current GitHub grant. An administrator can remove it. |
| Deferred | Hosted services | Account sync, collaborative editing, social discovery, hosted asset CDN and cross-device preview require separate infrastructure and privacy decisions. |
| Deferred | General execution | Arbitrary Node builds, shell processes and VS Code extension hosting remain outside the browser-native scope. |

See the [authoritative parity matrix](parity/codepen-2.md) and [campaign evidence](quality/campaign-candidate-review.md) for the implemented and reviewed scope.
