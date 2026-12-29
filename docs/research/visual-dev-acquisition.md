# Visual Dev acquisition decisions

Research checked against upstream repositories and documentation on 2026-12-28.
Licenses below describe the linked repositories; review individual packages
and notices again before copying or distributing code.

| Candidate | License / source | Decision |
| --- | --- | --- |
| Onlook | [Apache 2.0](https://github.com/onlook-dev/onlook/blob/main/LICENSE), [repository](https://github.com/onlook-dev/onlook) | Study source-aware canvas and framework adapters. Its React-oriented desktop architecture is not a drop-in browser runtime. |
| GrapesJS | [BSD 3-Clause](https://github.com/GrapesJS/grapesjs/blob/dev/packages/core/LICENSE), [components](https://grapesjs.com/docs/modules/Components.html) | Component model and editor serialization are useful references; adopting the editor would introduce a second document model. |
| Puck | [MIT](https://github.com/puckeditor/puck/blob/main/LICENSE), [docs](https://puckeditor.com/docs) | React component composition for configured fields; unsuitable as a general source editor. |
| Craft.js | [MIT](https://github.com/prevwong/craft.js/blob/master/LICENSE), [docs](https://craft.js.org/docs/overview) | React node editor requiring registered components and serialized state. Study interaction patterns only. |
| Webstudio | [AGPL 3.0](https://github.com/webstudio-is/webstudio/blob/main/LICENSE), [repository](https://github.com/webstudio-is/webstudio) | Useful responsive styling reference; separate model and copyleft obligations make wholesale reuse inappropriate. |
| Pinegrow | [Commercial product](https://pinegrow.com/) | Product reference only; no code acquired or redistribution rights assumed. |
| Chrome DevTools | [CSS inspection](https://developer.chrome.com/docs/devtools/css/) | Study computed versus authored styles and box geometry. Browser debugging privileges are unavailable to the sandbox. |

## Selected primitives

* [parse5](https://github.com/inikulin/parse5) ([MIT](https://github.com/inikulin/parse5/blob/master/LICENSE)) supplies HTML tree construction and source locations. It handles browser parsing rules, Unicode string offsets and entities; it is added as a direct dependency at the version already present in the lockfile. The location experiment and tests cover nested elements, void tags, collisions and duplicate attributes. It is loaded with the development harness, not the main startup path.
* [PostCSS](https://github.com/postcss/postcss) ([MIT](https://github.com/postcss/postcss/blob/main/LICENSE)) is already installed. [Its API](https://postcss.org/api/) exposes source positions; an offset experiment confirmed the end offset is exclusive. The adapter slices only the validated value. Parsing is bounded and complex declarations are rejected.
* [Babel parser](https://babeljs.io/docs/babel-parser) and TypeScript already support JSX syntax locations; neither proves runtime component ownership. Evaluate instrumentation and source maps when a React adapter has concrete requirements.
* Browser DOM geometry and CSS.supports supply observations and value checks without a canvas framework. Existing project storage, preview sandbox and conditional undo supply persistence and history. No drag and drop or canvas library is added before a production interaction requires one.

The incremental package is parse5; its transitive dependencies were already
present. Browser parsing is CPU work on the main thread, bounded by source and
element limits. A worker and revision keyed cache should be evaluated against
measured larger workloads. PostCSS and parse5 do not calculate the browser
cascade. No upstream editor code was copied. Outstanding research includes
CSS Modules, dynamic JSX identity, worker cancellation, and license review of
any future imported implementation.

## Integrated workspace references

| Reference | Runium decision |
| --- | --- |
| [Figma layers](https://help.figma.com/hc/en-us/articles/26584819173271-Layers-101-Get-started-with-layers) | Use a source tree and contextual properties with selection on the canvas. |
| [Webflow style inheritance](https://help.webflow.com/hc/en-us/articles/33961406388243-Style-first-last-odd-even-items-in-your-CMS) | Show explicit matching rules and warn about shared changes. Cascade ownership remains limited. |
| [Framer preview](https://www.framer.com/help/articles/how-to-preview-your-site/) | Offer viewport sizes and a separate interaction mode. |
| [Onlook](https://docs.onlook.com/start/welcome) | Keep authored source as the document and use bounded source operations. |
| [Pinegrow](https://pinegrow.com/) | Support visual editing alongside ordinary HTML and CSS source. |
| [Chrome DevTools CSS](https://developer.chrome.com/docs/devtools/css/reference) | Distinguish computed observations from authored declarations. |

The workspace uses the existing browser geometry APIs, parse5 and PostCSS. No additional editor framework or third party source was incorporated. The existing parser licenses and future adapter requirements are described above. The rendered panel comparison and current capability limits are recorded in the [implementation report](../quality/visual-dev-implementation.md).

## Figma parity research (2026-12-29)

Evidence level: documentation and upstream license inspection only. No hands-on
Figma, Penpot, Webflow, Framer, Sketch, Inkscape, Pinegrow or Onlook session was
performed for this review. Product documentation describes advertised behavior;
it does not establish interaction speed or parity. The existing Runium harness
and its tests are separate evidence, not a competitor benchmark.

| Reference | Documentation and workflow to investigate | Status |
| --- | --- | --- |
| Figma Design | [Auto layout](https://help.figma.com/hc/en-us/articles/360040451373-Guide-to-auto-layout-in-Figma), [layer operations](https://help.figma.com/hc/en-us/articles/26610806345623-Layers-101-Combine-layers), [components](https://help.figma.com/hc/en-us/articles/39635555294743-Components-collection-Components-fundamentals), [variables](https://help.figma.com/hc/en-us/articles/14506821864087-Overview-of-variables-collections-and-modes): arrange nested frames, reuse components, bind modes | Docs reviewed; actual interaction benchmarking pending. FigJam, Slides and Sites are outside the core comparison. |
| Penpot | [User guide](https://help.penpot.app/user-guide/): inspect flex/grid layouts, components and design tokens | Documentation reference; hands-on pending. |
| Webflow | [CSS grid](https://help.webflow.com/): responsive styles and layout | Documentation reference; hands-on pending. |
| Framer | [Help center](https://www.framer.com/help/): responsive stacks and interactions | Documentation reference; hands-on pending. |
| Sketch | [Documentation](https://www.sketch.com/docs/): symbols, overrides and layout | Documentation reference; hands-on pending. |
| Inkscape | [Manual](https://inkscape-manuals.readthedocs.io/): nodes, paths and boolean operations | Documentation reference; hands-on pending. |
| Chrome DevTools | [CSS inspection](https://developer.chrome.com/docs/devtools/css/): authored versus computed style and geometry | Docs reviewed; no privileged debugging integration. |
| Onlook | [Repository](https://github.com/onlook-dev/onlook): source aware React editing | Repository reference; no working session. |
| Pinegrow | [Product](https://pinegrow.com/): visual editing of existing web files | Product reference; commercial license, no code acquisition. |

### Graphical primitive decision

Upstream repository licenses inspected via GitHub on 2026-12-29. This is a
candidate evaluation, not a benchmark or a dependency approval. Check exact
package versions, transitive notices and measured bundle impact before adoption.

| Candidate | License | Fit and decision |
| --- | --- | --- |
| [Paper.js](https://github.com/paperjs/paper.js/blob/main/LICENSE.txt) | MIT | Vector paths, curves and boolean operations; candidate for SVG geometry. Separate derived scene requires explicit SVG serialization and precision tests. Defer until pen/boolean milestone. |
| [Fabric.js](https://github.com/fabricjs/fabric.js) | MIT | Canvas object transforms and controls; canvas object state would duplicate DOM/source. Reject as general workspace authority. |
| [Konva](https://github.com/konvajs/konva/blob/master/LICENSE) | MIT | Canvas scene graph and transforms; potential overlay rendering, but DOM geometry and accessibility require separate handling. Defer. |
| [SVG.js](https://github.com/svgdotjs/svg.js/blob/master/LICENSE.txt) | MIT | SVG DOM manipulation helpers; does not provide a full vector editor. Evaluate for authored SVG operations. |
| [Moveable](https://github.com/daybrush/moveable) | MIT | DOM transform handles; promising for pointer feedback, but mutations must remain temporary and commits layout aware. Prototype before adoption. |
| [Selecto](https://github.com/daybrush/selecto) | MIT | Marquee selection; candidate for selection geometry, with iframe coordinate and keyboard alternatives to validate. |
| [dnd-kit](https://github.com/clauderic/dnd-kit) | MIT | Accessible sortable interactions; candidate for layer reorder, subject to source-valid reparenting. |
| [Bezier.js](https://github.com/Pomax/bezierjs) | MIT | Curve mathematics, not a complete path boolean engine. Evaluate alongside Paper.js. |

No new graphics dependency is selected in this review. Existing DOM geometry,
parse5 and PostCSS remain the source-native foundation. For each prototype,
compare production bundle delta, pointer frame timing, keyboard equivalents,
browser support, undo and source round-trip against a dependency-free baseline.
Avoid persisting a canvas scene as a second source of truth. Browser rendering
and source parsing solve different problems; neither implies cascade provenance
or safe mapping for generated components.
