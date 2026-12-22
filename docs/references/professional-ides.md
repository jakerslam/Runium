# Professional IDE references

Reviewed 2026-12-22. The group includes full IDE products and editor foundations. An editor library is not an IDE and does not provide a terminal, project model, language server or debugger by itself.

## Visual Studio Code

- **Product / official sources:** [VS Code](https://code.visualstudio.com/), [docs](https://code.visualstudio.com/docs), [remote development](https://code.visualstudio.com/docs/remote/remote-overview), [source repository](https://github.com/microsoft/vscode).
- **Repository / license:** The source repository is MIT licensed. The distributed Microsoft product, Marketplace and individual extensions have separate terms and licenses; the source license does not grant blanket Marketplace compatibility.
- **Capabilities and architecture:** Multi-file workbench, commands/keybindings, extension host, language services, debugging, terminal, source control and remote workspaces. The browser-oriented workbench and extension APIs do not mean arbitrary desktop extensions work in a browser.
- **Interaction and visual strengths:** Command Palette, keyboard-first commands, activity/navigation surfaces, resizable panels, editor groups, search, Problems and integrated terminal form a coherent set of stable conventions.
- **Limitations and infrastructure:** Broad extension compatibility creates a large security and maintenance surface. Remote workflows install a server on a remote OS/container and need network and machine resources. The VS Code Server license restricts providing it as a public integrated service.
- **Reusable implementation / Runium lesson:** The open repository can be studied or reused subject to MIT notices, but extension/API, dependency and branding obligations need separate review. Runium can adopt discoverable commands and panel conventions without claiming VS Code compatibility or importing its extension host.
- **Evidence / confidence:** Official docs and repository directly support the capabilities, license boundary and remote model (**high**).

## CodeMirror 6

- **Product / official sources:** [CodeMirror](https://codemirror.net/), [system guide](https://codemirror.net/docs/guide/), [reference manual](https://codemirror.net/docs/ref/), [project discussion and source tracker](https://discuss.codemirror.net/t/codemirrors-migration-to-forgejo/9706), [current development source](https://code.haverbeke.berlin/codemirror/dev).
- **Repository / license:** MIT. The project moved development to its Forgejo instance; GitHub CodeMirror repositories were archived in April 2026. The old [GitHub development repository](https://github.com/codemirror/dev) is now a read-only archive, not the current maintenance location. Verify licenses for each module and any language-server/extension dependency before adding it.
- **Capabilities and architecture:** Modular editor assembled from state, view, language, command and extension packages. State transactions and extension points allow custom behavior and focused bundles.
- **Interaction and visual strengths:** A browser-native editing surface with composable keymaps, decorations and views; compact integrations can fit a product’s own interaction model.
- **Limitations and infrastructure:** CodeMirror is a code editor component, not a complete IDE. It does not supply project navigation, terminal execution, language intelligence or a debugger without other systems. Its modularity requires deliberate integration choices and bundling.
- **Reusable implementation / Runium lesson:** Existing Runium use of CodeMirror 6 aligns with a browser-first editor strategy. Keep workspace state, diagnostics and commands integrated at the app layer; avoid treating editor replacement as the primary answer to broader IDE gaps.
- **Evidence / confidence:** Official guide directly documents the modular architecture; official migration notice and repository status establish the source-host move (**high**).

## Monaco Editor

- **Product / official sources:** [Monaco Editor](https://microsoft.github.io/monaco-editor/), [source repository](https://github.com/microsoft/monaco-editor).
- **Repository / license:** MIT.
- **Capabilities and architecture:** Browser editor extracted from VS Code’s editor core. It provides models, language features and editor UI, but explicitly is not the full VS Code extension host/workbench.
- **Interaction and visual strengths:** Familiar VS Code text editing, minimap, decorations and language-service integration in an embeddable browser control.
- **Limitations and infrastructure:** Monaco and VS Code extensions are not interchangeable as whole ecosystems. Worker setup, language assets, bundle size and cross-origin worker hosting need application configuration. Monaco does not supply a project/runtime environment.
- **Reusable implementation / Runium lesson:** A possible editor alternative only if measured editing gaps justify migration. Runium already uses CodeMirror 6; adopting Monaco would not automatically deliver extensions or a full IDE.
- **Evidence / confidence:** Official project repository and documentation establish scope and license (**high**).

## Eclipse Theia

- **Product / official sources:** [Theia](https://theia-ide.org/), [docs](https://theia-ide.org/docs/), [architecture](https://theia-ide.org/docs/architecture/), [repository](https://github.com/eclipse-theia/theia).
- **Repository / license:** Eclipse Public License 2.0 for the project; check bundled extensions and dependencies individually.
- **Capabilities and architecture:** Extensible framework for browser and desktop IDEs. The documented architecture separates frontend and backend processes, communicates over JSON-RPC/WebSockets or HTTP, and composes features from Theia extensions. It supports a subset/compatible approach to VS Code APIs, with distinctions from the official extension host.
- **Interaction and visual strengths:** A configurable IDE foundation, not a fixed product UI; browser/desktop support and extension composition are central strengths.
- **Limitations and infrastructure:** A full Theia app normally has a Node backend and workspace/runtime services. It is substantially more architecture and operation than a static local-first browser editor. Extension compatibility must be checked per extension/API.
- **Reusable implementation / Runium lesson:** Useful for a future cloud/desktop IDE tournament if user evidence points to full IDE breadth. It does not fit the current static/browser-native release boundary without a separate backend decision.
- **Evidence / confidence:** Project docs directly support architecture and goals (**high**); fit to Runium is an architectural inference (**medium**).

## Cursor

Canonical profile: [Cursor in AI development](ai-development.md#cursor).

## JetBrains IDEs

- **Product / official sources:** [JetBrains IDEs](https://www.jetbrains.com/), [IntelliJ IDEA docs](https://www.jetbrains.com/help/idea/), [tool windows](https://www.jetbrains.com/help/idea/tool-windows.html), [refactoring](https://www.jetbrains.com/help/idea/refactoring-source-code.html), [community source](https://github.com/JetBrains/intellij-community).
- **Repository / license:** Commercial JetBrains IDEs are proprietary products. The public IntelliJ Platform/community repository is Apache-2.0; product editions, bundled plugins and third-party plugins can carry distinct terms.
- **Capabilities and architecture:** Language-aware project model, navigation, refactoring, inspections, run/debug configurations, tool windows, VCS and plugin-driven language/framework support. Product implementation spans IDE client and language-specific tooling; a single concise architecture claim is not established by the cited user docs.
- **Interaction and visual strengths:** Contextual refactorings, a persistent project structure view, keyboard-accessible tool windows and integrated run/debug tasks. The IDE can present relevant views when project structure or plugins justify them.
- **Limitations and infrastructure:** Rich project indexing and language support require local machine resources and installed toolchains. Product edition and plugin boundaries affect which features are available.
- **Reusable implementation / Runium lesson:** Study interaction patterns such as tool-window focus, contextual refactoring and result navigation. The public platform source may inform selected integrations, but wholesale adoption would expand Runium well beyond current browser scope.
- **Evidence / confidence:** Official user documentation supports workflow claims; license differs by repository and product edition (**high** for those distinctions).
