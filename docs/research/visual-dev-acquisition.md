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
