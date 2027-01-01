# Visual agent foundation

## Available through the existing MCP workspace

1. Call `get_workspace_info` for the project revision.
2. Call `list_visual_pages` to discover linked authored HTML documents.
3. Call `inspect_visual_elements` with a page and optional role, query, parent and pagination.
4. Call `inspect_visual_element` with the returned element ID and file revision.
5. Call `propose_visual_edits` with the project revision, file revision, page and text or inline style edits. Use `dryRun` to validate without creating a proposal.
6. Review the proposal in Runium when review mode is enabled, then call `apply_file_changes`. Inspect the running preview and use the existing checkpoint workflow to recover.

The operations use the same source planner and edit application code as Visual Dev. Element IDs are scoped to the inspected file revision; a changed project or file requires a fresh inspection. Reads honor the existing workspace permission and protected file rules. Applying edits uses the existing checkpoint and awaits the local persistence boundary. A successful source validation does not prove rendered appearance.

Supported structural proposals can duplicate simple elements without IDs, delete safe authored elements, reorder adjacent siblings, or insert supported elements into containers. Propose one structural edit at a time. Structural changes always require human approval, including in edit mode.

## Scope and limitations

- Discovery follows explicit links from the entry HTML document. It does not infer framework routes, dynamic links or server routes. Discovery is bounded to 100 HTML files and two million source characters; check the response's `limited` flag.
- Inspection describes authored HTML, not computed styles, accessibility trees or rendered instances. Shared CSS, component extraction, tokens and reparenting remain future work.
- Page view settings and selection are retained while switching documents in the mounted Visual Dev workspace. Selection is restored only when its source location still matches. These settings are not yet persisted across reloads.
- Source validation is not automated rendered verification. Verify the preview and application behavior separately. Framework route discovery and cross-page impact analysis remain open.
- No inference consumption or small-model advantage has been established. A comparative tournament and production dogfood are still required.

## Verification

The visual agent unit suite covers linked page discovery, lazy reads, permission restrictions, deterministic text escaping, dry runs, review approval and stale revisions. The existing MCP workspace suite covers shared proposal handling. Type checking is required before merge.

Run `node scripts/benchmark-visual-agent.mjs` for a synthetic local benchmark. One development machine run measured:

| Buttons | Median inspection | Source bytes | First ten summaries, bytes |
| --- | --- | --- | --- |
| 10 | 0.50 ms | 391 | 1,353 |
| 100 | 1.69 ms | 3,721 | 1,353 |
| 1,000 | 6.28 ms | 38,821 | 1,353 |

These are local processing times and serialized sizes, not model tokens or end-to-end task measurements. Results vary by machine and fixture.
