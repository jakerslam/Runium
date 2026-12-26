# Project library thumbnails

The Home and Library card art uses the same local thumbnail lookup. Cards keep a
16:9 art region in grid view and a compact image in list view. Missing or invalid
images use a project-type icon. User-supplied images remain supported.

## Capture and privacy

Open a project preview and choose **Preview tools and settings → Enable automatic
thumbnails**. The confirmation explains that rendered content may be private.
Capture is off by default and is scoped to the project. Disable it in the same
menu, or use the project action **Remove thumbnail** to delete the cached image
and disable capture. Duplicating a project copies its current image with
automatic capture disabled.

After a successful preview settles, the existing sandbox bridge serializes visible
DOM styles and rasterizes the preview locally through SVG and canvas. It crops to
16:9 and stores a 640 × 360 WebP in a separate IndexedDB store. Form values are
excluded, and password and one-time-code screens are never captured. The host checks the frame, token, request and preview revision before
accepting a result. No remote screenshot service or additional iframe is used.
A failed build or unsupported capture retains the previous image. Deleting a
project permanently removes its cached image; a recoverable deletion retains it.

This is best-effort capture. External images, tainted canvases, WebGL without a
retained drawing buffer, complex documents, loading states, and browsers that
cannot rasterize SVG foreign objects may fall back. Rendered text can still
contain sensitive data, so only enable capture for non-sensitive projects.
Screenshots are local and are not sent to integrations by this feature.

## Verification

The Chromium UI replay in `e2e/project-thumbnails.spec.ts` covers opt-in,
successful capture, reload, failed-build retention, grid/list, duplication and
removal, and checks that Home has no preview iframe. The production build also
passed the capture and persistence replay before the duplication case was added.
The duplication replay uncovered a card refresh race and passed after the fix. The
replay also verifies refresh after a successful source edit.

Evidence is in [the thumbnail evidence directory](./evidence/thumbnails/).
The example is Runium's synthetic counter, captured from its actual preview.
Its WebP was 3,072 bytes, or 4,119 data-URL characters. This small example is not
representative of image-heavy applications. No named external portfolio projects
were available in the isolated browser session. Their screenshots and WebGL
compatibility remain unverified. Large collections with real screenshots and
constrained-device performance remain to be measured.

To replay locally, run `pnpm exec playwright test e2e/project-thumbnails.spec.ts
--workers=1` with the normal Playwright server configuration. Set
`RUNIUM_THUMBNAIL_EVIDENCE=1` to regenerate the synthetic evidence.

The [home benchmark](./evidence/thumbnails/home-benchmark.json) creates
10, 50, 100 and 250 isolated projects through the UI. It measures one
Chromium run per size at 1440 × 900 with fallback art and Playwright overhead.
A repeatable run is available through `node scripts/benchmark-project-thumbnails.mjs`
with `RUNIUM_BENCH_URL` pointing at a running server. This does not measure
collections containing hundreds of real screenshots.
