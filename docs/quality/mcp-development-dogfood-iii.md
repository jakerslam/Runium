# MCP development dogfood III

Five real Codex sessions used the Runium MCP client with user configuration and rules disabled and a read-only host sandbox. The prompts required MCP for all workspace operations. Recorded events contained no host command or file-change tools. This is evidence of observed behavior, not a guarantee that read-only sandboxing prevents host reads.

| Task | Completed calls | Observations |
| --- | ---: | --- |
| A | 39 | Responsive two-page Forma gallery, persistent favorites and nested modules. Agent reported four tests and a passing named workflow. |
| B | 56 | React/TypeScript Orbit dashboard, shared state, nested components and browser Tailwind. Agent reported five tests and a passing workflow. |
| C | 28 | Multi-file scientific cooling analysis with NumPy, pandas and Matplotlib. Python and checkpoint calls were recorded. Plot and test results were agent-reported. |
| D | 15 | Seeded Strata priority regression corrected. Agent reported nine tests and a passing workflow. |
| E | 22 | Full baseline archive imported using the source profile. MCP exposed 480 safe files. Agent corrected hidden-path handling, added a regression test and invoked export_files. |

The [records and exported source](../../benchmarks/mcp-tournament-iii/results/) contain tool names, agent summaries, source snapshots and a ZIP export. A, B and D preview screenshots were independently rendered from exported fixtures in a sandboxed browser. They are not MCP screenshots. The harness used host tooling for setup, browser inspection and saving evidence. E's ZIP is returned by the MCP export tool and saved by the harness.

## Boundaries

The source-only import benchmark processed the 11,930,190-byte baseline archive into 529 project files. The recorded browser time and post-import heap are in [source-import.json](../../benchmarks/mcp-tournament-iii/source-import.json). Heap is a point-in-time Chromium estimate, not peak process memory. MCP filters protected content, which explains the smaller safe file count.

E reported hundreds of diagnostics because the browser cannot resolve the entire Runium build and its dependencies. The standalone regression ran in the browser. Full Node execution, host Git history and full self-hosting remain unavailable. Browser package support is limited to compatible modules. The external agent conversation remains in its client.

## Reproduction

Start the development server and set RUNIUM_DOGFOOD_URL to its origin. Run `node scripts/dogfood-mcp-iii.mjs` with RUNIUM_DOGFOOD_TASKS selecting A through E. E requires RUNIUM_DOGFOOD_ARCHIVE pointing to a trusted disposable ZIP. The script invokes Codex and may consume model allowance. The default D seed uses the previous tournament's exported Strata fixture. RUNIUM_DOGFOOD_VISUAL_ONLY=1 renders existing source exports for selected A, B or D. Do not pair a production workspace for these tests.
