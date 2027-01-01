# Floating agent and shared Vibe Code session

The workspace lazily mounts the existing Vibe Code workspace when the floating agent is first opened or Vibe Code is visited. The conversation panel has two presentations. The same mounted session owns the request controller, provider configuration, messages, proposals, and review actions across view changes. Changing projects unmounts the session and aborts its active request. A browser refresh cannot resume a network stream.

The floating panel is available in Simple Dev, Pro Dev and Visual Dev. It can be minimized, moved and resized on desktop. Position, size and visibility are local preferences. Narrow screens use a bottom sheet. The preference to hide it lives in Settings → Preferences.

## Context contract

The view and current file name are display information. File content is shared only when explicitly attached. Source selections are capped at 20,000 characters and verified against the current file before attachment. Visual selections use the existing source mapping and bounded context reference. The reference carries project identity, file identity, path and a content revision. Existing Vibe Code validation checks references before sending. Unsupported or stale selections must be selected again. Multiple visual selections are indicated but cannot yet be attached as a group.

The same Vibe Code proposal parser, revision validation, checkpoint and approval path handles edits. Compact review exposes individual source diffs and approval controls, with a route to the full review. A shared review lock prevents overlapping approval actions in the mounted session.

## Security and limits

No new inference endpoint or permission grant is introduced. Source attachments use the existing safe-file filter. Rendered content is treated as untrusted context. The floating UI does not automatically attach terminal output, credentials or the entire project. Existing provider authorization and usage accounting remain in the shared Vibe Code request path. There is no new per-interface accounting field.

The panel does not yet dispatch structured Visual Dev operations, automatically collect diagnostics or terminal output, or provide a docked mode. Full visual operation planning, multi-selection attachments, completion notifications, and live provider accounting verification remain follow-up work. See the verification report for evidence boundaries.
