# Vibe Code integration

Vibe Code is the third workspace view over the active project. It does not create an AI-owned copy. The Source surface uses the same file model and editor, Preview uses Runium's existing preview surface, and accepted changes pass through the existing project update and snapshot functions.

## Provider boundary

The browser sends the selected model and conversation messages to same-origin `POST /api/vibe`. The Vercel function keeps `OPENAI_API_KEY` on the server, validates the model and bounded text payload, rate-limits requests by client IP, requests an OpenAI stream, and relays text/usage frames. The browser can cancel the request. A missing server secret produces a visible configuration error.

Runium does not ask the developer to paste an OpenAI secret into the browser. OpenAI explicitly says API keys must not be deployed in browsers or mobile apps and recommends routing requests through a backend server ([API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)). The hosted connection requires `OPENAI_API_KEY` to be set as a Vercel server environment secret. No such value was present in this workspace, and no live-provider request was made.

The provider boundary currently has one adapter (OpenAI Chat Completions streaming) and three allowed models. Adding another provider should extend the server adapter and model list; it must not move provider credentials into browser storage, project data, logs, or source.

## Proposal contract

The assistant may return a JSON `changes` array with validated operations:

- `write`: create a file or replace its complete content.
- `delete`: remove a file.
- `rename`: move a file to a distinct safe path.
- `package-add` / `package-remove`: update the project's browser dependency list.

Each change is reviewed independently. Before acceptance, Runium compares the proposal baseline with current content (or dependency state), checks rename collisions, and saves a recovery snapshot. The browser applies a proposal only through the shared project update path. This prevents stale proposals from overwriting manual edits.

Conversations are archived per project in browser local storage. API keys, provider environment values, and request credentials are not stored there. Usage text is shown when the provider returns token counts.

## Verification status

- Deterministic browser fixture covers server error/retry, streaming, file edit, stale conflict, rename, delete, dependency add, checkpoint, conversation restore, project continuity, and mobile preview fit.
- API handler tests cover missing server configuration, method restriction, and cross-origin rejection.
- Live streaming, billing metadata, and cancellation against a real authorized OpenAI key remain unverified because no `OPENAI_API_KEY` is configured.
