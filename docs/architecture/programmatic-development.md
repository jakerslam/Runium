# Programmatic development

Runium's browser workspace is authoritative. The local companion authenticates
clients and forwards requests to the paired browser project; it does not host a
second project store. Closing or refreshing the tab ends the session. Pair again
and authorize each client before resuming.

## Acquisition

Import in the Library before pairing. For a large GitHub repository, choose
Advanced import options and enter repository-relative paths, one per line.
The importer includes matching files and ancestor configuration, preserves the
repository, requested ref and resolved commit, and keeps the existing transfer
limits for selected content. It rejects truncated trees and unsupported selected
links. This is a source snapshot without Git history. Add required shared
dependencies explicitly. Review exported changes against the recorded commit in
an authorized checkout before integration. Direct publication of a scoped
snapshot is blocked.

## Reads and changes

The registry in mcp/registry.mjs defines the available tools. Pairing a workspace
and authorizing a client are separate steps. Read access does not grant edits.
Use read_file with inclusive startLine and endLine for up to 200 lines and
20,000 characters. A ranged read loads only the selected file body, returns a
content ID, and reports truncation. It does not return the project revision.
Use get_workspace_info for the revision required by proposals. Legacy full
reads and project wide operations may materialize the full source snapshot.

Propose changes against the current revision and apply the returned proposal.
Review mode requires approval. Structural operations and restoration require
approval even in editing mode. Writes pass through the shared workspace save
boundary. Local Git stage, unstage and commit use propose_git_change and
apply_git_change in development mode. Each requires explicit approval. Commit
must name all staged safe files. Status or source changes invalidate the
proposal. No MCP remote push is provided; use the Git panel with explicit
destination and authorization.

## Execution and recovery

Discover development tasks and runtime capabilities before running them.
Browser builds and tests support a limited set of packages and matchers.
They do not execute arbitrary Node scripts. Workflow status and cancellation
report execution results. Preview inspection returns bounded element data.
Checkpoints use the existing project history; restoration requires review.

The local companion needs the paired browser open. Loopback is local to the
machine running the client and is not reachable from a remote agent by default.
Use an authorized local client or an independently authorized checkout. Native
execution remains experimental and disabled in production pending security
review. No headless project store or hosted execution is enabled.

### Targeted edits over MCP

Use `propose_text_replacements` for an existing safe file when only a small fragment changes. Supply the current workspace `revision` and one to twenty `{ path, oldText, newText }` objects. Every literal fragment must occur exactly once at the point it is replaced, and all replacements are validated before a proposal is created. Apply using the existing `apply_file_changes` approval flow. This avoids transmitting the full file or rebuilding unchanged text. Existing protected-file, credential, content size and revision checks still apply.
