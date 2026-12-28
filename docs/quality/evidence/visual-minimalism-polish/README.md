# Selection and visual minimalism polish

## Baseline and changes

The baseline used commit `2c94125`. The rendered audit identified a conversation edge stripe, a Pro Dev activity stripe and editor underline, colored mode selection surfaces, and accent-colored Home tabs and connection options.

Selection now uses neutral theme tokens across Home, Development Coordination, shared pickers, Simple Dev, Pro Dev and Vibe Code. Mode identity remains on the view icons. Structural separators, focus rings, drag targets, diagnostics and diff colors remain intentional.

## Rendered evidence

The [before](before/) and [after](after/) directories contain matching Chromium captures in Light and Dark modes. Each theme includes the empty Home, populated Library, empty Favorites, Settings, creation dialog, project menu, Simple Dev tabs, Pro Dev activity/editor/bottom panel, Vibe conversation and source inspector, Google Gemini connection dialog, and narrow Home and Vibe layouts.

The capture script is `scripts/capture-visual-minimalism.mjs`. Set `VISUAL_PHASE` and `RUNIUM_VISUAL_URL` to capture a running baseline or modified build. The script creates a local synthetic counter project in an isolated browser context.

## Verification

- Reviewed rendered captures in both themes, including the former Pro Dev underline and Vibe sidebar stripe.
- Focused browser tests cover semantic selection, keyboard focus, removal of the two decorative pseudo-elements and mobile navigation.
- Typecheck, production build and source-file size ratchet passed.
- Unit suite passed 572 tests with one skipped.
- Integrated release status is recorded in the release pull request and its deployment checks.
