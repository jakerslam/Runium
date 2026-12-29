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

## Integration reconciliation

The earlier standalone development prototype was consolidated into the existing
Visual Dev workspace on main. The integrated workspace uses the shared project
save queue, source inspector, rendered Layers and preview bridge. Rectangle and
ellipse insertion now use the same source transaction as other inserted elements.
The standalone prototype screenshots below are historical exploratory evidence.
Current integrated screenshots and acceptance results are recorded in
[implementation quality](visual-dev-implementation.md) and
[inspector quality](visual-dev-inspector.md).

The prototype's multi-selection and transform gesture experiments were not
ported. Multi-selection remains a roadmap item. No public parity claim is made.
The existing integrated Visual Dev availability is controlled by
`VITE_VISUAL_DEV_ENABLED`. Source mapping remains limited to supported HTML.

## Release checks

Before integration, the unit suite passed 622 tests with one skipped, and the
production build and type checking passed. The full browser run initially
reported three failures in outdated account and home test expectations.
All three reproduced on clean HEAD. Expectations were updated to the current
sign-in dialog and device profile, and the four affected browser tests passed.
The integrated release requires its own CI result.

Professional designer review, competitor hands-on benchmarks and large-document
performance measurements remain outstanding. No complete parity score is assigned.
