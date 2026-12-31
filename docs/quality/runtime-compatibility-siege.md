# Runtime compatibility and polish

## Baseline and scope

The production alias runium.vercel.app reported READY at a9579e291487a069b2002895fb91ef702cd0427c, version 0.28.3. Work began from that revision in isolated worktrees. No paid inference, cloud activation or public acquisition was enabled.

The [pinned corpus](compatibility-corpus.json) was replayed through Chromium against the local UI with external requests blocked. [Raw baseline observations](evidence/runtime-siege/baseline-0.28.3.json) retain the original results. The harness reported 24 passing tests in 3.4 minutes, but its assertions do not establish application compatibility. Only 2 projects rendered the edited source marker. Eight initial previews displayed Counter, 13 timed out, and two runs did not complete reload. Twenty-two retained the selected project after reload. Five exports contained the edit marker. These are observations, not full compatibility scores. Initial iframe content can be stale, so preview identity remains unverified until the edited source marker appears. The replay now labels that distinction explicitly. No live third-party functionality or remote Git was verified.

## Visual comparison

The screenshots below were captured in Chromium at 1440 × 900 using separate baseline and working builds with reduced motion. They show local UI, without live provider credentials.

- Vibe welcome [before](evidence/runtime-siege/vibe-before.png) and [after](evidence/runtime-siege/vibe-after.png). Draft starters now populate and focus the composer without sending or replacing an existing draft.
- Connections [before](evidence/runtime-siege/connections-before.png) and [after](evidence/runtime-siege/connections-after.png). The chooser separates existing connections from actions and uses a compact list.
- Settings now aligns profile controls in a bounded reading column and preserves keyboard focus indicators. Simple Dev errors wrap and expose their full message alongside console and dismiss actions.

Reference principles came from official documentation for [Replit Preview](https://docs.replit.com/features/editor/preview), [VS Code layout](https://code.visualstudio.com/docs/editing/getting-started/userinterface) and [Figma layer properties](https://help.figma.com/hc/en-us/articles/360039832014-Design-prototype-and-explore-layer-properties-in-the-right-sidebar). These references were reviewed as documentation, not hands-on competitor tests. Visual scores remain unverified pending independent professional review.

## Issue register

| ID | Surface | Severity | Reproduction and cause | Action and evidence | Status |
| --- | --- | --- | --- | --- | --- |
| RC-01 | Corpus preview | P1 | Import then run immediately. An existing iframe can satisfy the body check before the new build appears. | Require an authored marker to establish preview identity; preserve raw observations. | Harness corrected, replay required |
| VP-01 | Vibe welcome | P2 | Open Vibe without a model. No way to prepare a suggested prompt. | Draft starters populate and focus the composer, with no transmission. Onboarding browser test covers this. | Local verification |
| VP-02 | Connections | P2 | Open AI Connections. Connection actions occupy individually outlined cards. | Compact grouped actions with clear hierarchy. Screenshots above. | Local verification |
| VP-03 | Simple Dev | P2 | Run a project with a missing source. The error is truncated in a single line. | Wrap details and retain console and dismiss actions. Browser regression added. | Local verification |
| MOB-01 | Simple Dev touch | P2 | At 390 px the surface controls measured 30 px high. | Increase touch control height to 44 px on coarse pointers. Browser geometry regression added. | Emulation only |

## Infrastructure and launch gates

OmniRoute and cloud activation remain gated. The independent gateway build attempt used npm ci and the documented Webpack override. The build exceeded a 180-second bounded watchdog after growing by 2.2 GiB. Native dependency checks passed. No live inference or billing was enabled. See [infrastructure readiness](prelaunch-infra-readiness.md) for remaining authorization, quota and storage requirements.

Public launch remains on hold. Browser emulation does not verify native mobile keyboards or touch selection. Physical iOS Safari and Android Chrome review, live authorized provider accounting, secure backup and restore, and independent security acceptance remain outstanding.

## Independent interface review

A separate reviewer inspected Settings at 1024 px and Vibe draft starters and
Connections at 390 px in light and dark themes. The draft populated the composer,
all five connection options remained visible, and the checked pages had no
horizontal document overflow. Desktop editor tabs and focused panel headers
were also reviewed in Simple and Pro Dev. This was an automated rendered review,
with no physical device or professional designer sign-off.
