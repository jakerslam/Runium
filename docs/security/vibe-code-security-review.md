# Vibe Code security review

Prepared 2026-12-22 from the current source and deterministic tests. This reviews the implemented BYOK flow; it is not a general security certification or a live-provider audit.

## Data flow and trust boundary

```text
Selected safe project context + conversation
  -> browser memory and local project-scoped conversation storage
  -> same-origin POST /api/vibe
       x-runium-provider-key header + bounded text body
  -> fixed OpenAI or Ollama Cloud host over HTTPS
  -> streamed text and provider-reported usage
  -> untrusted proposal parser and path checks in the browser
  -> user review, conflict preflight, checkpoint, shared project update
```

The model has no filesystem, terminal, preview-control, browser, network or tool access. It can only return text and proposed file/dependency operations. A proposal does not change a project until the user accepts it.

## Controls verified in source

| Threat | Current control | Limit or residual risk |
| --- | --- | --- |
| Key persistence or accidental project export | Key in React/module memory; no local-storage write; reload clears it; API errors do not echo it | Browser memory and the HTTP header are available to the page runtime. An XSS or compromised browser extension could read/use it. Runium's serverless infrastructure sees the header in transit. |
| Arbitrary endpoint / SSRF | Provider ID selects one of two hard-coded HTTPS base URLs; user does not enter a URL | Additional providers require a reviewed allowlist and protocol adapter. |
| Cross-origin browser request | POST requires a matching `Origin`/`Host`; no permissive CORS response is added | This is a browser-origin check, not user authentication. Non-browser clients can call the public route and provide their own key. |
| Request abuse | 12 POST requests per minute per observed address, bounded messages, 55-second operation timeout, 15-second model-list timeout | The limiter is in-memory and per serverless process; it is not a distributed quota. The client address is derived from request headers/socket and should be strengthened before any server-managed credential or shared quota is introduced. |
| Oversized chat input | At most 32 messages, 100,000 chars per message, and 250,000 total chars | The serverless platform parses the incoming JSON before handler validation; deployment-level body limits still matter. Output size has an 8,192-token requested ceiling, but provider behavior can vary. |
| Prompt injection from project files | System prompt identifies project text, file names, comments and diagnostics as untrusted; no tools or privileged actions exist | Prompt instructions are not a formal isolation boundary. A model may still produce unsafe or incorrect text/proposals. Review remains required. |
| Unsafe path and destructive proposal | Writes/deletes/renames use relative normalized paths; absolute, empty, dot, traversal, backslash and protected secret/binary paths are rejected before display and again at batch apply | Path checks are a conservative denylist and do not prove a change is semantically safe. Dependency names are syntax checked, not package reputation audited. |
| Credential leakage through context or output | Protected paths, likely inline credential patterns, binary/data URLs, control characters and files over 100 KB are excluded; credential-like proposal content is blocked | Heuristics can miss secrets in unusual formats. Users should inspect selected context and every proposal. |
| Stale or partial multi-file edit | File baseline and existence are rechecked; rename collisions rejected; accept-all applies to a clone and commits only after all checks pass, after a single recovery snapshot | This is a browser-local synchronous project update, not a distributed transaction with external agents. |
| Untrusted response HTML | Markdown renderer emits React text/elements, only permits HTTP(S) links, and code blocks escape source through React text rendering | The parser is deliberately small; advanced Markdown syntax is not supported. |

## Context and project isolation

Conversation and draft state is keyed by active project. Provider keys are keyed by provider in one page runtime and are independent of project storage. A project change does not copy files from the previous project into the request: context is built from the active project and explicitly selected references. `e2e/vibe-project-drafts.spec.ts` covers draft separation across project switches. Direct live-provider confirmation of the full data boundary remains pending.

The context picker labels which checked files, selected text and diagnostics will be sent. It starts from a safe active text file and supports explicit additions. Do not attach files that contain credentials or private data even when the filter does not recognize them.

## Deployment and product limits

This route is a public BYOK relay: a user must supply their own provider credential. Runium does not have a server-side model key, user-account authorization, or server-managed credit pool. The provider owns model access, usage and billing. The route's in-memory rate limit is best-effort and should not be represented as a durable quota. Before introducing shared server credentials, shared usage limits, custom endpoints or external-agent access, add authenticated user/session identity, project-bound scopes, distributed throttling, structured audit events that redact credentials, and independent review of the deployment's header/log behavior.

## Dependency audit

The campaign's first `corepack pnpm audit --prod` reported 27 advisories (7 high, 19 moderate and 1 low). The lockfile and vulnerable direct/transitive package ranges were updated; the final `corepack pnpm audit --prod` reported 0 advisories. Updates include PostCSS, Svelte, esbuild, source-map-js, isomorphic-git and semver, with transitive overrides for vulnerable parser/glob packages. The first broad Svelte override selected 5.63.0 and failed the browser Svelte starter fixture. It was narrowed to the minimum patched Svelte 5.55.7 and the starter manifest was aligned; the Svelte acceptance workflow then passed. Final full results after rebasing onto current `main`: 331 unit tests across 74 files; typecheck and production build pass; browser acceptance 106 passed and 1 credential-gated real-Git test skipped.

## Tests and review references

- `src/runtime/vibeApi.test.ts`: provider allowlist, key required, key does not echo, fixed destination and origin rejection.
- `src/runtime/vibeApiClient.test.ts`: SSE text/usage/error and abort handling.
- `src/components/Utilities/codeStudioVibePresentation.test.tsx`: context filters, malformed path rejection, and atomic stale proposal behavior.
- `e2e/dogfood-campaign.spec.ts`: synthetic UI key forwarded only to `/api/vibe`, not persisted, and cleared on reload; proposal review, retry, stop and clipboard behavior.

The tests use synthetic values. They do not establish a real provider account, quota, deployment limiter, XSS resistance or end-to-end production header logging behavior.
