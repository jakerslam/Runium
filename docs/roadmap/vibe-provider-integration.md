# Vibe Code provider integration

Prepared 2026-12-22. The current integration is a bring-your-own-key (BYOK) relay for OpenAI-compatible chat APIs. Provider support is based on the implemented request path, not on the provider selector alone.

## Supported paths

| Provider | Endpoint used by Runium | Key supplied in UI | Model discovery | Current limits |
| --- | --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | OpenAI API key | Authenticated `/v1/models` IDs are loaded at runtime | Text chat and streaming only. No provider tools, vision, audio, price catalog or model capability metadata. |
| Ollama Cloud | `https://ollama.com/v1` | Ollama Cloud API key | Authenticated `/v1/models` IDs are loaded at runtime | Text chat and streaming only. This does not connect to a user's local Ollama daemon. |

The provider selector and model list are app-owned controls. The provider API key can be entered in Vibe Code's **Provider settings** dialog. Loading a model list sends the key to the Runium same-origin API route, which forwards an authenticated request to the fixed selected provider. Clicking **Test model** sends one short prompt (`Reply with the single word OK.`); the UI warns the provider may bill it. The test is optional; loading the key and model is enough to send chat.

Keys live in React state and a module-level in-memory map so the user can switch Runium development views in the same tab. They are not written to local storage, project files, exports, or conversation data; a page reload clears the key. Requests carry the key in `x-runium-provider-key` to `/api/vibe`, then as a Bearer credential to the selected provider. It is therefore transient in Runium application storage, but it is present in transit through the Runium serverless function. See the [security review](../security/vibe-code-security-review.md).

The provider key shared in the conversation was not copied into repository files, command arguments, tests, screenshots, or logs. Use the Provider settings dialog for a live check.

## Request behavior

- `GET /api/vibe` returns provider capability labels and explicitly reports no server-held key; it does not offer model IDs until a user key is supplied.
- `POST /api/vibe` accepts `models`, `test` and `chat` actions. The server selects from fixed provider hosts, so users cannot supply an arbitrary destination URL. Model catalogues are capped at 1 MiB and 500 returned IDs.
- Chat requests accept up to 32 text messages and 250,000 total characters. Provider responses stream as text/usage/done events, with an 8,192-token output request ceiling.
- Usage shown in the UI is provider-reported token usage. It is not a price estimate or context-window utilization figure. Rates and total model context are not inferred.
- No tools are exposed to the model. The provider can suggest file operations in a structured proposal; Runium validates the proposal and asks the user to review it.

## Library and provider references

Runium uses pinned `ai@7.1.17` and `@ai-sdk/openai@4.0.143`. The Vercel AI SDK documentation describes provider-neutral model interfaces and the OpenAI provider's chat/streaming support: [providers and models](https://ai-sdk.dev/docs/foundations/providers-and-models) and [OpenAI provider](https://ai-sdk.dev/providers/ai-sdk-providers/openai). The OpenAI-compatible connection uses the provider's `baseURL` configuration.

Provider-specific protocol references: [OpenAI API authentication](https://platform.openai.com/docs/api-reference/introduction), [Ollama OpenAI-compatible chat](https://docs.ollama.com/api/openai-chat-completions), [Ollama OpenAI-compatible model list](https://docs.ollama.com/api/openai-models), and [Ollama Cloud quickstart](https://docs.ollama.com/quickstart). These docs support the API shapes only; they do not establish that a particular user key or model can access the live service.

## Explicitly unsupported

Anthropic, Gemini, OpenRouter, arbitrary OpenAI-compatible endpoints, local Ollama, tool calling, image/audio input, reasoning controls, model-specific context limits and pricing are not implemented. They should not be exposed as working options until the adapter, capability evidence, credential handling, security review and provider-specific tests exist. Dynamic model IDs alone do not imply that every model supports the same request features.

## Verification state

Deterministic route fixtures verify model discovery, credential forwarding without echo, catalogue-size limits, request validation, error handling and SSE decoding. A browser test verifies that a synthetic key is absent from local storage and disappears after reload. A live OpenAI or Ollama request has not yet been completed from the UI in this campaign. The remaining live step is for the user to enter their chosen key directly into Provider settings, load models, choose one, and optionally run the disclosed test prompt.
