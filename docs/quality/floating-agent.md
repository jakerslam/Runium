# Floating agent verification

## Scope

This increment delivers shared floating chat, explicit file and single-selection context, compact source proposal review and responsive presentation. It retains the existing Vibe Code provider and approval path. Structured Visual Dev operations and automatic diagnostics are not implemented in this increment.

## Evidence

- [Light desktop](evidence/floating-agent/light.png)
- [Dark desktop](evidence/floating-agent/dark.png)
- [Narrow screen](evidence/floating-agent/mobile.png)
- Browser tests in `e2e/floating-agent.spec.ts` exercise shared conversations, streaming across view changes, one request per send, proposal approval, selection attachment, draft retention, mobile layout, repositioning, and visibility preferences.
- Existing Vibe context, continuity, onboarding and Visual Dev foundation browser tests were also exercised. Provider responses in these tests are simulated. No live inference or provider billing was verified.
- Local unit suite passed 732 tests with 2 skipped. Type checking, file-size check and production build passed.

## Interaction measurements

A local Chromium run at 1440 × 900 measured click-to-visible latency at 415 ms on first open and 64, 56 and 70 ms on subsequent opens. These are automation timings including Playwright action and assertion overhead, not device performance guarantees. Memory, real provider latency and token savings remain unmeasured.

## Design choices

The implementation combines a compact launcher with a movable, resizable desktop panel and a narrow-screen sheet. A permanently docked panel would consume workspace width, so it was deferred. The existing Vibe conversation rendering and theme tokens are reused. Screenshots were captured with local test projects.

## Review and limits

Source review covered project switching, explicit context sharing, safe-file filtering, stale references, and duplicate approval prevention. This was implementation-side review. Independent security and visual review remain outstanding. Browser automation does not establish physical-device keyboard behavior. Live provider accounting, including durable per-user billing, remains unverified here.
