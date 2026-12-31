# Project compatibility tournament

## Scope and method

The [corpus](compatibility-corpus.json) pins 24 public repositories by commit.
Licenses are the GitHub repository license metadata at acquisition; individual
assets and subdirectories may carry additional terms. Fetch only for evaluation
and retain upstream notices. The archives are not committed to Runium.

```sh
python3 scripts/fetch-compatibility-corpus.py /tmp/runium-corpus
RUNIUM_COMPAT_CORPUS_PATH=/tmp/runium-corpus \
  PLAYWRIGHT_BASE_URL=http://127.0.0.1:5189 \
  pnpm exec playwright test e2e/compatibility-tournament.spec.ts --workers=2
```

Start the development server at the given address first, or omit
`PLAYWRIGHT_BASE_URL` to let Playwright start its server. Set
`RUNIUM_COMPAT_RESULTS_PATH` to retain result JSON elsewhere. Each test uses
an isolated browser context and imports a ZIP through the visible project menu.
The fetcher removes the GitHub archive's outer packaging directory; it does not
rewrite file contents. The replay opens Simple Dev, runs the preview, reads
the console, edits root HTML where present, exports source, and reloads. It
records elapsed time and UI input events. External requests are blocked and
their origins recorded, so this is not a live API or CDN compatibility test.
No imported code is run outside the preview sandbox.

The test is an observation harness: a passing Playwright test means the attempt
was recorded, **not** that the project is compatible. Read each result's
`steps`, `error`, `blockedRequests`, and export comparisons. The harness does
not install dependencies or exercise every application's meaningful controls.
It does not verify Git, backend services, or native devices. Project selection
after reload alone does not verify every file's durability.

## Scoring and classification

Use the campaign weights: import 10%, dependencies 15%, execution 25%, editing
15%, application functionality 15%, persistence 10%, export 10%. Score each
criterion only after observing it; leave untested criteria unscored. Require
successful meaningful application actions, dependency resolution, a verified
source change, reload and matching export before calling a project fully
compatible. A static body alone is insufficient. Record unsupported framework,
backend and sandbox requirements explicitly. Investigate advertised workflows
that fail as defects rather than treating all failures as unsupported.

## Storage boundary

Legacy synchronous storage writes cannot wait for the opaque iframe's message
to the host. Acknowledging locally would reintroduce the loss on immediate
reload. Granting same-origin access to a same-origin sandbox would expose the
workspace to untrusted application code. A separate per-project origin could
provide native synchronous storage but needs origin isolation, retention and
deployment design; browser partitioning still affects availability. The existing
asynchronous, acknowledged project-scoped API remains the supported path.
Legacy synchronous writes reject before mutation; imported source is never
rewritten automatically. See [preview storage](../architecture/preview-storage.md)
and the [durability register](durability-incidents.md).

## Observed baseline: cdeb1d0

Chromium, local development server. First pass attempted all 24; the second pass added source edits and preview checks for the completed rows below. A dash means not verified. Preview means a frame was observed, not that the application ran. The first pass was interrupted after 21 exports; the second was interrupted to prepare the report. Results are provisional. No project qualifies as fully compatible.

| Repository | Import | Preview observation | Edit → preview | Export | Classification / limitation |
|---|---|---|---|---|---|
| mdn/beginner-html-site-scripted | Yes | Runtime error | Yes | ZIP | Partial: runtime error |
| taniarascia/mvc | Yes | Text visible | Yes | ZIP | Partial: basic edit verified |
| X1-Il/ToDo-app | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| vladocar/Minimal-Notes | Yes | Build errors | — | ZIP | Partial: build errors |
| ahmadassaf/code-notes | Yes | Text visible | — | ZIP | Unverified: application behavior |
| jakearchibald/svgomg | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| gothinkster/react-redux-realworld-example-app | Yes | Text visible | — | ZIP | Unverified: application behavior |
| alan2207/bulletproof-react | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| devias-io/material-kit-react | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| shadcnstore/shadcn-dashboard-landing-template | Yes | No text observed | — | ZIP | Unverified: application behavior |
| ChatGPTNextWeb/NextChat | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| epicweb-dev/epic-stack | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| GoogleChromeLabs/proxx | Yes | Build errors | — | ZIP | Partial: build errors |
| gothinkster/vue-realworld-example-app | Yes | Build errors | — | — | Partial: build errors |
| sveltejs/realworld | Yes | No text observed | — | ZIP | Unverified: application behavior |
| vuejs/vue-hackernews-2.0 | Yes | Build errors | — | ZIP | Partial: build errors |
| soybeanjs/soybean-admin | Yes | Text visible | — | — | Unverified: application behavior |
| vbenjs/vue-vben-admin | Yes | Size limit | — | — | Unsupported: source size limit |
| nuxt/examples | Yes | No text observed | — | ZIP | Unverified: application behavior |
| davidgaroro/vuetify-todo-pwa | Yes | Build errors | — | ZIP | Partial: build errors |
| excalidraw/excalidraw | Yes | Size limit | — | — | Unsupported: source size limit |
| josdejong/jsoneditor | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| ant-design/ant-design-pro | Yes | Size limit | — | ZIP | Unsupported: source size limit |
| verlok/vanilla-lazyload | Yes | No text observed | — | — | Unverified: application behavior |

A separate instrumented replay of taniarascia/mvc recorded 10 clicks, 36 input events, 2 keydowns and 5.1 seconds. Its exported ZIP contained the edited index and all original paths; only index.html differed. Counts depend on the editor and browser. The MDN example emitted a stack overflow in its prompt flow, and external fonts were blocked by the test policy. Framework projects often exceeded the 2 MiB preview limit; this is a known resource boundary. Framework builds, external APIs, persistence of every file, and Git remain unverified. No weighted totals are assigned to unmeasured criteria.
