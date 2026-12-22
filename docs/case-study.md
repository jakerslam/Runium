# Runium: a browser-native development workspace

Runium is a local-first workspace for building and debugging web projects in the browser. It combines an approachable playground, a multi-file IDE, and a project-aware conversational workflow around the same browser-local files and preview.

![Advanced Dev with Explorer, editor, terminal, diagnostics, and preview](quality/evidence/campaign-production/advanced-terminal-1440.png)

## Three development experiences

**Simple Dev** keeps HTML, CSS, JavaScript, and a live preview close together for small experiments and teaching. It includes formatting, project files, settings, and portable project export.

![Simple Dev workspace](design/evidence/product-identity-simple-1440.png)

**Advanced Dev** adds a file explorer, project-wide search, editor groups, Quick Open, Command Palette, packages, History, Git, Tests, terminal, Problems, and dockable preview. Its interactions borrow familiar IDE conventions while staying inside a browser tab.

![Advanced Dev Explorer and Terminal](design/evidence/activity-sidebar-terminal-1440.png)

**Vibe Code** keeps project context, conversation, proposed edits, review, and recovery tied to the active project. Provider-backed generation remains gated on server-side configuration; fixture workflows are identified as deterministic.

![Vibe Code with project context and review](design/evidence/vibe-code-marketdemand-1440.png)

## Architecture

The UI is built with React and TypeScript. CodeMirror provides editing, Dockview manages editor and panel arrangements, and a sandboxed iframe runs compiled previews. Project documents and assets live in IndexedDB for the current browser profile. ZIP export is the portable backup path; a browser File System Access connection is available only where the API is present and the user selects a folder.

Compilation uses a browser-safe processor registry and web workers/WASM where needed. The supported path includes HTML/CSS/JavaScript, TypeScript/JSX, selected pre-processors, package-backed ESM imports, diagnostics and formatters. Tailwind v4 build mode scans project source in-browser and emits static CSS. It now includes an inline source map for authored CSS; detected utility candidates do not carry exact HTML/TSX source offsets. Executable Node configuration, arbitrary plugins, npm lifecycle scripts and an OS shell are not part of this runtime.

## Engineering challenges

- **Useful IDE behavior without an OS process.** Files, previews, history, terminal commands and local Git have browser-defined boundaries. Runium reports these boundaries instead of implying an operating-system shell or general Node environment.
- **Portable builds.** Browser-compatible compiler outputs, binary files, project source and generated-page hashes need to survive archive export. The source ZIP path now delays object-URL cleanup until the browser can consume it.
- **Compiler traceability.** Tailwind’s public compiler can return decoded source maps, while the browser scanner supplies candidate strings rather than source coordinates. The current implementation preserves the mappings it can prove and documents what it cannot map.
- **Multiple interaction modes.** Simple, Advanced and Vibe share a project without pretending to be the same interface. Cross-view persistence, panel control, keyboard operation and narrow layouts receive separate acceptance coverage.
- **Local-only project data.** A browser profile is not a hosted sync account. The user remains responsible for export and backup, and browser storage can be evicted.

## Dogfood evidence

The Market Lens React + TypeScript utility uses an inspectable bundled fixture, selector-driven state, multiple components and responsive tables. Runium’s preview showed the Fitness/Lehi sample as 82,000 residents, two sample listings and 41,000 residents per listing. At a 375px preview width, the page had no horizontal overflow. Its heuristic data labels make clear that the prototype is not a revenue forecast or recommendation.

The separate Jacob Haslam portfolio has four project case studies and remains a local, standalone website. Chromium checks covered category filtering, direct case-study hashes, image loading and desktop/mobile document width. Its source and portable archive stay outside the Runium product.

Current dogfood details, reproduction steps and limitations are in the [campaign dogfood report](quality/campaign-dogfood.md) and [friction register](quality/real-world-friction-register.md). Screenshots in this case study come from rendered Runium sessions. They are product evidence, not customer adoption or endorsements.

## Validation and release

The repository includes Vitest unit tests, Playwright browser acceptance, typechecking and a production build. Release evidence names the exact commit served by the production alias and distinguishes local results from live checks. See [final release evidence](quality/campaign-release-evidence.md) and the [finite closure checklist](quality/final-closure-checklist.md).

## Known limits

- Browser IndexedDB is local to one profile and may be cleared by the browser.
- No general Node.js runtime, npm install, native add-ons, long-running server process or operating-system shell is provided.
- Package resolution depends on browser-compatible ESM delivery and the network; CORS, registry and CDN failures can prevent a package from loading.
- File System Access, touch gestures and assistive-technology behavior vary by browser/device. Chromium emulation is not physical-device verification.
- Live Vibe Code requires an authorized server-side provider secret. No fixture is presented as a live provider response.
- CodePen hosted services, social discovery, account sync and collaboration are not reproduced. Authenticated task-by-task CodePen comparison remains an external gate.
- Runium does not operate a hosted asset CDN or publish sites on the user’s behalf. Its publishing path targets a user-owned GitHub Pages repository.

Runium is ready for real developer feedback within this browser-native scope when the [release gates](quality/final-closure-checklist.md) pass. Broader hosted services or unrestricted execution would need separate product and infrastructure decisions.
