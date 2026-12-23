# Interaction reference review

Documentation review only. No authenticated competitor sessions were available for this review.

| Reference | Pattern reviewed | Runium application |
| --- | --- | --- |
| [VS Code](https://code.visualstudio.com/docs/editing/getting-started/userinterface) | Activity bar and contextual side panels | Keep the rail separate from the panel and expose actions near their target. |
| [JetBrains](https://www.jetbrains.com/help/idea/project-tool-window.html) | Project views and toolbar actions | Keep project actions in the project context and provide keyboard access. |
| [CodePen](https://blog.codepen.io/documentation/editor-view/) | Separate source and preview surfaces | Preserve the low-friction web editing view and its preview controls. |
| [Replit](https://docs.repl.it/features/editor/editor-and-tools) | Project files and tools in one workspace | Keep navigation and execution tools available without requiring a separate application. |
| [Cursor](https://prod.cursor.com/blog/agent-best-practices) | Context and review in agent workflows | Show selected context and retain explicit review before applying proposals. |
| [Figma](https://help.figma.com/hc/en-us/articles/360040328653-Use-Figma-products-with-a-keyboard) | Keyboard access to frequent operations | Preserve visible focus and allow keyboard dismissal of transient controls. |
| [Linear](https://linear.app/docs) | Documentation and keyboard-oriented navigation | Keep frequent project actions reachable from the focused control. |

The Library action popup now measures available space, scrolls within the viewport and restores focus on dismissal. The Studio overflow also scrolls within the viewport. Replay covers keyboard navigation on a 320px screen and the project lifecycle. See the paired Library screenshots in `fortification-evidence/`. The reference review informs these adaptations; it does not establish feature parity.
