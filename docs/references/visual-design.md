# Visual design references

Reviewed 2026-12-22. This category separates design documents and handoff products from editors that directly manipulate running application source.

## Figma

- **Product / official sources:** [Figma Design](https://www.figma.com/design/), [prototyping](https://help.figma.com/hc/en-us/articles/360040314193-Guide-to-prototyping-in-Figma), [Dev Mode](https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode-in-Figma), [Dev Mode and agents](https://www.figma.com/dev-mode/).
- **Repository / license:** Figma product is proprietary; no public product source repository identified. Some APIs, plugins and protocol servers are separate projects with separate licenses.
- **Capabilities and architecture:** Collaborative design canvas, reusable components/variables, interactive prototypes, Dev Mode inspection, code snippets/Code Connect, and MCP context for agentic tools. The source of truth is a design document; ordinary design objects are not arbitrary application code.
- **Interaction and visual strengths:** Strong canvas, layers, component variants, responsive layout concepts, multiplayer review and design annotations. Dev Mode provides a distinct developer-focused view with readiness and handoff context.
- **Limitations and infrastructure:** Hosted collaboration/account service. Design-to-code snippets and linked components assist handoff but do not establish arbitrary framework round-tripping or source mutation fidelity.
- **Reusable implementation / Runium lesson:** Study selection, layers, responsive controls, design tokens and developer handoff. Treat design artifact editing and source-connected app editing as different jobs; no Figma product source to reuse.
- **Evidence / confidence:** Official docs establish the features and developer boundary (**high**); claims of generated code being production-ready are vendor claims, not independently validated here.

## Webflow

- **Product / official sources:** [Webflow](https://webflow.com/), [code export documentation](https://help.webflow.com/hc/en-us/articles/33961386739347-How-do-I-export-my-Webflow-site-code).
- **Repository / license:** Hosted proprietary product; no public product source repository identified.
- **Capabilities and architecture:** Visual page/site authoring with layout, interactions, CMS and hosting. Export can produce HTML, CSS, JavaScript and assets on eligible Workspace plans.
- **Interaction and visual strengths:** Direct manipulation is paired with semantic web concepts such as containers, class/style systems, grid/flex layout, breakpoints and reusable components. The designer serves as the primary authoring model.
- **Limitations and infrastructure:** Export excludes important service-backed pieces, including CMS data, ecommerce/database content, some components/functionality and localized content. Forms and search may not work in exported sites. Hosting is needed for some product behavior.
- **Reusable implementation / Runium lesson:** Study visual CSS controls and responsive layout. This is a visual-first platform with export, not a bidirectional editor for arbitrary existing application repositories. No source available for reuse.
- **Evidence / confidence:** Official export docs directly enumerate inclusion and exclusion behavior (**high**).

## Onlook

- **Product / official sources:** [Onlook](https://onlook.com/), [features](https://onlook.ai/features), [repository](https://github.com/onlook-dev/onlook), [repository README](https://github.com/onlook-dev/onlook/blob/main/README.md).
- **Repository / license:** Public source repository, Apache-2.0. The repo describes a desktop app; verify the current release, packages and dependencies before selecting anything for browser embedding.
- **Capabilities and architecture:** Current repository materials describe a local desktop canvas that opens a Git repository and runs the developer’s own dev server. The website highlights visual selection/editing in code; older feature material centers on React/Next.js and Tailwind. Public materials have shifted over time, so broad framework claims should be treated as vendor-described, not independently proven.
- **Interaction and visual strengths:** Select elements in a real rendered app, then refine actual code; project-local source and existing components can remain the artifact. MCP and agent integration are additional documented paths.
- **Limitations and infrastructure:** The editor uses local process access, desktop packaging and a project’s dev server; browser deployment would need a different security/runtime model. Dynamic DOM/source associations, shared styles, generated elements and arbitrary frameworks complicate edits. The current source is large and includes product-level infrastructure; reuse is not a drop-in component.
- **Reusable implementation / Runium lesson:** Strongest research candidate for React/Tailwind source-connected visual editing. Inspect selection-to-source mapping, edit transactions and fallback behavior in a bounded prototype only after the CodePen/release and user-demand gates. Review Apache notices and each dependency.
- **Evidence / confidence:** Current repository and website confirm the public project and stated workflow; scope details are partly vendor claims and have changed (**medium-high**).

## Builder.io

- **Product / official sources:** [Builder](https://www.builder.io/), [technical overview](https://site.builder.io/c/docs/how-builder-works-technical), [SDK repository](https://github.com/BuilderIO/builder).
- **Repository / license:** Hosted Builder platform is proprietary. The public SDK monorepo is MIT licensed; this does not license the visual editor service or all services/content.
- **Capabilities and architecture:** Builder’s docs describe visual editing over content served through APIs, dynamic framework rendering, registered custom components and a components-only mode. The platform can combine its content model with a customer’s existing component library.
- **Interaction and visual strengths:** Reusable component registration connects the visual canvas to a controlled application component set. A visual editor can expose business-safe properties rather than attempting to understand every code construct.
- **Limitations and infrastructure:** Builder content and editor service are hosted. A data/content model and SDK integration remain part of the architecture; this is not an arbitrary source-file round-trip guarantee. Framework adapters and account/service dependencies need consideration.
- **Reusable implementation / Runium lesson:** Study registered-component mode as a lower-risk first visual-editing boundary. The open SDK can be inspected under MIT, subject to per-package review, but hosted editor functionality cannot be assumed reusable.
- **Evidence / confidence:** Official technical docs and repository directly support SDK/content/component facts (**high**). Performance and fidelity remain unbenchmarked.

## GrapesJS

- **Product / official sources:** [GrapesJS](https://grapesjs.com/), [docs](https://grapesjs.com/docs/), [getting started](https://grapesjs.com/docs/getting-started.html), [repository](https://github.com/GrapesJS/grapesjs), [license](https://github.com/GrapesJS/grapesjs/blob/dev/packages/core/LICENSE).
- **Repository / license:** Active public framework; BSD 3-Clause license in the reviewed core package. Check package licenses and notices across the monorepo.
- **Capabilities and architecture:** Embeddable web-builder framework with components, canvas views, styles, blocks, commands, project storage, import/export and custom managers. Its component model describes both rendered canvas and resulting code; it is not a general AST editor for arbitrary source.
- **Interaction and visual strengths:** A mature, extensible canvas/property-manager pattern with configurable blocks, asset manager, style manager and storage interface.
- **Limitations and infrastructure:** The primary model is a structured page/component builder. Existing hand-authored React/Vue/Svelte source is not automatically a safe round-trip target. Product quality and accessibility depend on the host integration and chosen plugins.
- **Reusable implementation / Runium lesson:** Candidate for a standalone, registered-component/HTML builder tournament if users ask for visual page authoring. Do not assume importing the package solves source maps, arbitrary framework round-tripping or Runium history integration.
- **Evidence / confidence:** Official docs and repository verify architecture and license (**high**).

## Puck

- **Product / official sources:** [Puck](https://puckeditor.com/), [docs](https://puckeditor.com/docs), [GitHub](https://github.com/puckeditor/puck).
- **Repository / license:** Active public React editor under MIT.
- **Capabilities and architecture:** Embeddable React visual editor configured with a registry of host-provided components and editable fields. Page data is stored as structured JSON and rendered through registered React components.
- **Interaction and visual strengths:** Component-first canvas and explicit fields make product-specific constraints possible; slots/nesting and inline editing support controlled content authoring.
- **Limitations and infrastructure:** Requires config and component registration. It edits its structured page data model, not arbitrary JSX files bidirectionally. The registration/schema and render adapters need to be maintained with the application.
- **Reusable implementation / Runium lesson:** Candidate foundation for a registered-component visual editor. Its controlled data model is likely safer than unrestricted source transformation but would need an explicit conversion or new project format decision, which conflicts with Runium’s portable-source principle unless source is generated and remains primary.
- **Evidence / confidence:** Official repository/docs support editor, component and storage model and MIT license (**high**).
