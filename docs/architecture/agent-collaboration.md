# Agent collaboration

Runium keeps project knowledge and collaboration records in the browser workspace. External agents retain their own execution tools and retrieve instructions through the existing local MCP connection. A connected client is required for delivery.

## Existing records

The Vibe conversation repository owns conversations and message identity. Development Coordination owns tasks and their revisions. Collaboration references these records by ID. References and assignments do not grant permission to read or modify their targets.

## Boundaries

An agent's display name is a label. An owner must explicitly associate an agent and grant access to the project. Each client connection has its own lifecycle and expires independently of the agent identity. Grants can be revoked without deleting the conversation history.

Conversation access requires explicit sharing and the corresponding read or write permission. Drafts and private conversations stay private. Retrieved prompts and reported activity are untrusted context and cannot authorize tools or approvals.

The local MCP companion and browser pairing remain the transport boundary. Browser storage is local to the origin and profile. An open, paired workspace is required for external access. There is no hosted relay or automatic agent scheduling.

## Identity and sessions

An owner creates an agent association and selects individual permissions in the project header or Vibe Code's Agent access control. Runium generates a random credential, displays it once and stores its SHA 256 digest. The agent ID remains stable across connections. The credential can be replaced while keeping the identity and history. Replacement invalidates the previous credential and its connections. Revoking the grant prevents further collaboration access.

The MCP client supplies `RUNIUM_AGENT_TOKEN` to the local companion through its environment. It is never a tool argument. The paired browser validates the credential against the project grant and creates a connection. Each operation checks the grant and connection again. Client names and task assignments alone confer no rights. The separate workspace permission prompt still controls source access and editing.

Connections expire after 90 seconds without a heartbeat. Only connections established in the current browser runtime can appear online. After reload, historical connections appear unknown until a client pairs and connects again. A running tool call can show Working. Blocked and review states are explicitly labeled as agent reports. Tool outcomes recorded by Runium carry observed provenance and contain tool names and outcomes only.

## Conversations and instructions

Conversations remain in the existing Vibe repository. Sharing is an explicit per conversation choice. Unshared threads and drafts are excluded. A grant needs conversation read access plus the relevant prompt or response permission. Search is deterministic, bounded and returns stable message IDs, timestamps, authors and provenance. Context retrieval supports a message cursor or a surrounding message ID. Secret patterns are redacted as a precaution, and retrieved text remains untrusted.

The mailbox stores instructions for a specific agent. Saving creates a pending record. Retrieval marks it retrieved, acknowledgement is idempotent, and a response requires an acknowledgement and the write permission. An instruction is never marked delivered merely because an owner saved it. Responses appear alongside their instruction in the agent panel. Reported progress is stored separately from observed tool outcomes.

Each project update uses an IndexedDB transaction and resolves only after completion. Strict durability is requested when supported. Browser eviction, clearing site data and storage failures remain possible. Existing conversations and coordination tasks retain their own storage and recovery rules. Local task assignment updates the existing task using its expected revision.

Local task details can link a Runium GitHub issue as a friction reference. The task remains authoritative for its own status and assignment. The link is a locator and never fetches issue contents or grants access to another project.

## Transport

Install the matching local MCP companion, pair the workspace in AI Connections, and authorize each client. Set the credential in the client's environment and restart its MCP server. Grant only the collaboration permissions needed. The client can discover its identity and assignments, retrieve and acknowledge instructions, search explicitly shared prompts, report activity and publish a response. The protocol uses polling through the existing local bridge. There is no push delivery while the browser is closed.

The companion package documents installation and environment configuration. Codex supports local stdio servers and forwarded environment variables in its [MCP configuration](https://learn.chatgpt.com/docs/extend/mcp?surface=cli). Claude Code documents [local stdio servers](https://code.claude.com/docs/en/mcp). Client support for MCP does not imply a native conversation transport or permission to execute arbitrary commands.

## Interface choices

The project header provides access from Simple Dev and Pro Dev. Vibe Code exposes the same control next to the conversation title, with an explicit sharing choice. Development Coordination assigns existing local tasks from the task detail. The participant dialog keeps permissions and older records behind progressive disclosure.

The design comparison considered a header control, the Coordination section, Vibe navigation and an expanded panel. The header provides discovery across views. Vibe supplies the conversation sharing context. Task detail keeps assignment with the authoritative record. A permanently expanded panel would consume workspace space and a Coordination only entry would hide the feature during editing.
