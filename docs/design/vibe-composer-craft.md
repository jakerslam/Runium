# Vibe Code conversation design

## Reference review

The baseline screenshots in [vibe-craft](evidence/vibe-craft/) show the repeated title, disconnected provider controls, and the separate keyboard instruction row. The same sandbox and desktop viewport were used for the before and after captures.

The review used public product documentation and examples. Authenticated competitor sessions were unavailable.

- [ChatGPT attachments](https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt) places attachment access in the composer.
- [Claude uploads](https://support.claude.com/en/articles/8241126-uploading-files-to-claude) uses a compact attachment entry point.
- [Cursor documentation](https://docs.cursor.com/context/@-symbols/overview) redirected to the current coding-agent documentation during review. Its project context and review examples informed the file picker.
- [Codex](https://openai.com/index/introducing-the-codex-app/) keeps reviewable changes associated with the conversation.
- [Linear](https://linear.app/now/invisible-details) emphasizes predictable contextual menus and keyboard access.

## Candidates

| Candidate | Layout | Assessment |
| --- | --- | --- |
| A | Separate model row, input, and action row | Clear labels, but uses too much vertical space. |
| B | Context chips and input above a single utility toolbar | Keeps the message primary and provides a consistent send position. |
| C | Inline model and send beside the input | Compact at wide widths, cramped at 280px. |

B was selected for clarity and predictable narrow-panel behavior. Suggestions use one row per action at narrow widths and two columns when the panel permits. Connection configuration remains in the existing dialog. External agents connect through the existing MCP settings and do not receive an embedded chat surface.

## Visual review and interaction

The evidence folder includes before and after widths, mobile, connection settings, context selection, and a conversation. Connected and conversation screenshots use a deterministic provider mock. No paid requests were made. The MCP screenshot shows the existing setup surface, with no pairing claimed for this session.

The browser regression covers panel geometry, suggestions, connection controls, draft restoration, context removal, and keyboard dismissal. Existing dogfood tests cover streaming, cancellation, proposal review and revision protection with a mock provider. Project-wide context requires explicit opt-in. An active safe file remains the initial attachment as before.
