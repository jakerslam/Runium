# Development Coordination — visual polish cycle log

Formal three-cycle review against Linear-style density and Runium Home tokens.

## Cycle A — Board density & lifecycle (PR #120 commits 1–2)

| Step | Friction | Fix |
|------|----------|-----|
| Render | Blocked tasks hidden inside In Progress | Dedicated Blocked column |
| Render | PR titles unreadable walls of text | Split `#` / conventional prefix / title |
| Render | Overview duplicated Kanban | Overview → operational panels; Tasks → board |
| Light/dark | Hardcoded blue tab underline | `--home-accent` |

Evidence: `coordination-local-1440.png`

## Cycle B — List workflow & drawer (PR #120 commit 3–4)

| Step | Friction | Fix |
|------|----------|-----|
| Render | No high-density PR review path | List view + filters (persisted) |
| Render | Drawer missing drift / dependencies | Scope comparison, overlaps, merge readiness |
| Interaction | Summary metrics inert | Deep links → filtered list (lifecycle, blocked) |
| CI | Board only on Tasks tab | E2e navigation fixes |

## Cycle C — Operational signals & MCP (PR #120 commits 5+)

| Step | Friction | Fix |
|------|----------|-----|
| Render | Merge stacks invisible | `buildMergeQueueEntries` UI |
| Render | Test file deletions buried | Queue warning row + `branch_behind` blockers |
| Render | Blank board on slow first Tasks load | Column skeleton shimmer |
| Interaction | Local status only in drawer | Drag-and-drop between columns (local only) |
| Render | Column headings scroll away | Sticky column headers in horizontal board |
| Semantics | Overlap = generic warning | Risk taxonomy labels |
| Integration | MCP coordination unwired | `coordination_*` + `coordination_github_snapshot` |
| Light/dark | Status reds/greens fixed hex | `--dc-success` / `--dc-warn` / `--dc-danger` on `.dc-root` |

Evidence: `coordination-github-1440.png`

## Residual (acceptable)

- GitHub agent identity remains login-based unless local claim/MCP used.
- Deployments: surfaced when snapshot includes them; live Vercel polling unchanged.
- Drag-and-drop intentionally disabled for GitHub authoritative tasks.