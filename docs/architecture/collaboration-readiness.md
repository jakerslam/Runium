# Collaboration readiness

## Scope and architecture autopsy

Vibe remains a local coding workspace. Inspection of `CodeStudioVibeWorkspace`,
`codeStudioVibePresentation`, `vibeConversationStorage`, the provider clients,
`localProfile`, and `coordination/model` found:

- Previously messages contained only a provider role, text and timestamp. A role
  could not identify an author or distinguish two agents using one model.
- Conversations already had independent IDs and project-scoped history.
  Drafts and pending proposals had separate local keys; proposal application
  checks the original file contents and saves a recovery checkpoint.
- Activity was a transient UI list, and streaming was tied to the last assistant
  message. There was no independent execution identity.
- Development Coordination already owns task IDs, revisions, assignments,
  scopes and external links. Vibe had no task link. Creating another task store
  would introduce competing authority.
- Local profiles provide a stable local human ID. Provider settings identify a
  connection and model, not a participant. Existing context selection, read-only
  browser terminal restrictions and proposal review govern the solo flow.

## Current domain

`runtime/vibeCollaboration.ts` defines participant identities (human, agent,
service, system), conversation membership and modes, message identity and
provenance, typed development references, and separate session and activity
records. A participant ID is distinct from its display name and provider.
The local coding assistant has a stable ID independent of the selected model.
The solo composer still submits directly to that assistant. Local human identity
comes from the existing profile; neither identity is a credential.

Messages retain role for provider compatibility. The UI uses author metadata
for locally authored messages. Legacy messages receive deterministic IDs and
explicit legacy provenance; old human authors are not attributed to the current
profile. Provider adapters transmit only role and content for supported chat
roles, never participant metadata or system/service messages. Execution
activity is stored separately from message content and displayed in the
existing activity inspector. Sessions record the initiator, target, workspace,
provider/model, lifecycle and optional task reference. An unfinished session
loaded from disk is marked interrupted; it is not reconnected or resumed.

The routing helper requires an explicit human instruction and matching member
identities. It does not authorize tools. The current composer only executes in
agent mode; hybrid routing is a model capability, not an enabled group UI.
Ordinary messages do not themselves authorize or trigger execution.

## Tasks and references

`DevelopmentTask` in `runtime/coordination/model.ts` remains authoritative.
`taskReference` links by project and task ID without copying task state.
Multiple conversations and sessions can point to the same task. File references
on new messages use project and file IDs. Other reference kinds allow revision
information where available. A reference is a locator, not permission to read.
Future planning views can resolve the same coordination records; GitHub IDs
and synchronization semantics remain owned by the coordination provider.

## Persistence and recovery

`runtime/vibeConversationRepository.ts` exposes asynchronous load/save
contracts around the existing localStorage v2 collection. It reads v1 when v2
is absent, upgrades records in memory, and writes the compatible v2 shape on
normal save. Existing v1 data is retained. Invalid JSON is surfaced without
overwriting it. Existing per-conversation draft and proposal keys, provider
settings and project storage are unchanged. History retains its existing
30 conversation limit. Local storage is not a transactional database; quota
failures are reported. Remote implementations need ordering, idempotency,
revision checks, offline queues and conflict resolution before use.

## Authorization

Membership, authorship, task assignment and references do not confer repository,
runtime, command, credential, deployment or approval rights. The local routing
check is not an authorization service. Existing user-selected context filtering,
restricted browser commands and explicit change review remain the execution
boundaries. Message text cannot create trusted approval or system events.
Native runtime and MCP permissions remain separate from messaging. No remote
native execution or credential sharing is enabled.

## Future collaboration

A future Slack-like channel or direct message can use the same conversation
and author records, with explicit agent routing and independent sessions.
A Linear-like planning view can resolve the existing task IDs and expose
assignments, dependencies and verification without duplicating task state.
These are extension points, not live collaboration features.

Remote collaboration still requires authentication, organization and project
access controls, invitations, membership and session revocation, tenant
isolation, message authorization, audit logs, attachment access, credential
isolation, rate limits and abuse prevention. Synchronization, presence,
notifications, read receipts and hosted storage are deferred. Local fixtures
exercise representation and routing only; they do not establish live multiuser
security or synchronization.
