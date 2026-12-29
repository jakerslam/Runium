# Visual Dev Figma parity quality evidence

## Independent engineering review

The reviewing agent inspected the workspace, source mapper, transaction and
storage code, preview bridge, and inspector operations. This is an engineering
review, not a professional designer review.

The source mapper supports bounded static HTML. Runtime, foreign namespace,
and framework-generated elements remain outside the editable mapping. Preview
messages are untrusted. The host checks the frame, session and build identity,
then reparses the source and checks the project revision before planning edits.
The iframe uses an opaque sandbox. Project saves await the IndexedDB transaction
completion and use baseline conflict checks. Visual undo awaits persistence.

Review findings at the initial workspace checkpoint:

- Existing project selection initially used catalog metadata without loading file
  bodies. Opening a project must hydrate it first.
- The Border field requested an unsupported CSS shorthand. Use supported
  longhands or explicitly support and validate the shorthand.
- The development-only workspace route was linked from the library without a
  production gate. Keep links consistent with the experimental activation gate.
- CSS values shown by the browser are computed values. Inline source writes can
  affect the cascade differently from a shared stylesheet change. Document this
  limitation and verify actual preview output.
- Existing selection overlays and viewport scroll need additional multi-selection
  and keyboard replay coverage. Independent professional designer review remains
  outstanding.

## Automated checks

The reviewer ran `pnpm exec vitest run src/runtime/visualDev/visualDev.test.ts src/runtime/visualDev/visualInspector.test.ts`.
Both files passed, with 12 tests at the review checkpoint. These checks cover
source transforms, stale revisions, unsafe values, persistence failure, undo,
shape insertion and source export. Browser interaction, theme and narrow layout
verification require separate evidence.

## Browser review

The reviewer used a fresh Chromium context and a disposable project through
the rendered development workspace. Text editing, width editing and undo
passed at 1440 × 900 with a light system preference and 390 × 844 with a dark
system preference. Inserting an ellipse into the selected main container
rendered an editable HTML shape. These are exploratory checks, not a visual
sign-off from a professional designer.

One replay found that restoring the selection overwrote the saved status
message with the selection notice. The rendered shape persisted successfully.
This feedback defect was reported to the implementation owner.

## Experimental workspace replay

The development-only workspace at `/__visual-dev/workspace` opens local projects.
The library project details dialog links to it in development builds. The
workspace is excluded from production activation.

The browser replay covers text editing, inline typography, resize and move
gestures, undo, reload, normal-flow insertion, shift selection and a shared
style edit. A second assignment edits the Fieldnotes dashboard and checks the
same authored document at desktop and mobile viewport widths. These are
functional browser assertions against the rendered sandbox. The dashboard
fixture is in `src/dev/fixtures` and remains ordinary HTML and CSS.

Screenshots from Chromium are in
[`evidence/visual-dev-figma-core`](evidence/visual-dev-figma-core/).
The foundation screenshot shows the previous internal harness. The contextual
inspector and dashboard screenshots show the new development workspace.
The narrow dark screenshot shows the stacked workspace at 390px. These are
actual captures of the running interface.

Run `pnpm exec playwright test e2e/visual-dev-workspace.spec.ts
e2e/visual-dev-foundations.spec.ts` for the focused replay. The dashboard test
records selection and save-to-render wall time through visible assertions.
These timings include Playwright overhead and are not frame-rate measurements.

### Remaining acceptance gaps

The current implementation is an incremental prototype. It lacks marquee
selection, source-aware reparenting and grouping, reusable components, native
SVG editing, responsive rule editing, complete keyboard manipulation and
measured large-document frame and memory budgets. It does not support editing
React-generated DOM. Multi-selection applies the same inline property to each
selected element. The inspector does not yet resolve authored CSS provenance.
Independent professional designer review and public security acceptance
remain outstanding. No Figma parity or public release is claimed.

## Final independent acceptance replay

The reviewing agent ran
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:5471 pnpm exec playwright test e2e/visual-dev-workspace.spec.ts --workers=1 --reporter=line`.
Both tests passed in 6.4 seconds. The workspace test exercised rendered text and
style edits, resize, move, undo, insertion, shift multi-selection, shared width
changes and reload. The dashboard assignment exercised responsive preview and
source editing. The dashboard recorded 50 ms for selection and 88 ms for
save-to-render in this run, including Playwright overhead.

A separate browser replay reopened a previously created dashboard from the
project picker, edited its heading and verified the edit after reload. The
initial hydration issue is resolved. Code review also confirmed the library
link is development-gated and border controls now use supported longhands.

A final manual browser replay found the saved status can be replaced by
“Ready · local source” during preview rebuilding. The source change persisted,
but the success acknowledgement is less clear. This was reported to the
implementation owner. Public activation and professional designer review remain
outside this acceptance result.

### Measured dashboard replay

The local Chromium replay of the Fieldnotes study measured 63 ms from the
Playwright click through the selection assertion and 117 ms from editing through
the rendered save assertion. These are single-run wall times on the local
Apple Silicon development machine. They include automation overhead. The
independent reviewer measured 50 ms and 88 ms respectively in a separate run.
No large-document or frame timing claim is made.

The focused browser suite passed three tests, including keyboard tool switching
and panning. The unit suite passed 622 tests with one skipped at the earlier
checkpoint. The production build and engineering health checks passed.
An initial full browser run reported 342 passed, 26 skipped and 15 failed.
Several failures involved navigation during concurrent development edits.
The account dialog failures also reproduced on a clean HEAD worktree. A stable
replay is required before release acceptance.

### Stable release checks

The stable full browser replay finished with 355 passed, 26 skipped and
3 failed. All three failures reproduced on a clean HEAD worktree
with the same test commands. Two account tests expect the old Welcome to
Runium dialog. The home navigation test expects the Local profile region.
These pre-existing failures remain open and block a claim of a fully passing
integrated browser suite. The Visual Dev tests passed in that replay.

The final unit suite passed 622 tests with one skipped. Type checking,
production build and engineering health checks passed. Production activation
remains disabled.

### Preliminary core assessment

This implementation self-assessment uses the roadmap's 0–5 scale.
Functional completeness 2, interaction quality 2, source fidelity 3,
accessibility 2 and reliability 2. Performance remains unscored because
single interaction timings do not establish a frame or memory budget.
The weighted score for measured dimensions is 2.0 / 4.5 possible weighted
points. No complete parity score is assigned. Independent engineering
replay is recorded above. Professional designer review is still pending.
