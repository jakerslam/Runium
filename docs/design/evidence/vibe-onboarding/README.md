# Vibe Code onboarding evidence

These screenshots show the browser UI with deterministic mocked API provider and external companion responses. No real credentials or external inference were used.

The browser regression covers widths of 320, 390, 768, 1024 and 1440 pixels. The mobile screenshot uses 390 pixels and the remaining screenshots use 1440 pixels.

To capture the images again, run `RUNIUM_VIBE_EVIDENCE=docs/design/evidence/vibe-onboarding pnpm exec playwright test e2e/vibe-onboarding.spec.ts --workers=1`.
