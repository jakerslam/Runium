# Runium competitive reference library

Research checkpoint: **2026-12-22**. This library is a product and architecture reference for future Runium decisions. It is not an implementation plan and does not approve new views.

## How to use it

| File | Reference area |
| --- | --- |
| [Coding playgrounds](coding-playgrounds.md) | CodePen, JSFiddle, JS Bin, CodeSandbox, StackBlitz |
| [Professional IDEs](professional-ides.md) | VS Code, CodeMirror, Monaco, Theia, Cursor, JetBrains |
| [AI development](ai-development.md) | Replit, Lovable, Bolt, Cursor, Codex, Claude Code, v0 |
| [Vibe Code competitive assessment](vibe-code-competitive-assessment.md) | Public-docs workflow comparison and Runium's adaptive-hybrid layout tournament |
| [Visual design](visual-design.md) | Figma, Webflow, Onlook, Builder.io, GrapesJS, Puck |
| [Block programming](block-programming.md) | Blockly, MakeCode, Scratch, Snap!, Node-RED |
| [Cloud development](cloud-development.md) | Browser runtimes, remote workspaces, managed compute |
| [Agent orchestration](agent-orchestration.md) | Coding agents, SDKs, protocols, workflow runtimes |
| [Multimodal authoring comparison](multimodal-authoring.md) | Capability matrix and evidence-backed differentiation |

Each product has one canonical profile. Other pages link to that profile to avoid conflicting copies of product claims.

## Profile fields

Profiles record the product, official site and docs, public source repository and license when available, relevant capabilities, documented architecture, interaction strengths, known limitations, infrastructure requirements, reusable implementations, Runium lessons, investigation date, and evidence confidence. “Not disclosed” means the reviewed official sources did not establish the detail; it is not a claim about hidden implementation.

## Evidence and confidence

- **Verified** means the fact is directly supported by a product’s official documentation, official repository or a direct observation. A vendor’s feature description verifies that it documents or offers a capability; it does not independently verify reliability, quality, or marketing claims.
- **Inference** identifies a design or architecture conclusion drawn from documented behavior. It is not presented as vendor fact.
- **High confidence** means primary sources directly support the bounded claim. **Medium confidence** means the claim is partly inferred, the source is broad or the product was not independently exercised. Confidence describes the evidence, not product quality.
- Repositories and licenses are checked at the product/repository level, not inferred from a package name. A product with no public product repository is marked proprietary/closed source based on the public access reviewed. Review package-level licenses before adoption; monorepos can contain exceptions.
- This is desk research. It is not a current-version benchmark, security audit, authenticated account review, or license opinion. Pricing, plan gates, availability and product behavior can change.

## Maintenance

For a major product proposal, revisit the canonical profile and the relevant Runium feasibility document. Record the check date, changed capability, primary source, confidence, and effect on the proposed decision. Check repository activity and licenses before acquiring code. Keep previously disproved approaches and constraints visible so later reviews can see why they were rejected.

The 2026-12-22 pass found several source-status details worth retaining: Blockly’s GitHub repository now redirects to the Raspberry Pi Foundation; the old Scratch GUI repository is archived and points to the editor monorepo; CodeMirror moved active development from GitHub to a Forgejo host and archived its GitHub repositories; and CodePen API v2 documents agent/tool clients. New maintained framework references include Puck, OpenAI Agents SDK, Google ADK, LangGraph and CrewAI. See their canonical profiles before considering adoption.

Existing evidence remains in [competitor pain points](../research/competitor-pain-points.md), [competitive advantages](../quality/competitive-advantages.md), and the [CodePen 2.0 parity matrix](../parity/codepen-2.md). Those documents remain authoritative for their respective evidence and Runium status; this library does not replace or silently revise them.
