# Built-in free AI investigation

## Decision

Keep Runium Free AI unavailable. FreeAI documents server-side web-app calls, but we have not established permission to provide shared platform inference to Runium's users. Do not configure a platform key or expose a gateway until the operator confirms the applicable terms in writing. No paid fallback is approved.

## Evidence

- [FreeAI API reference](https://www.freeai.com/docs) documents bearer authentication, OpenAI-compatible Chat Completions, model listing, streaming and tools. Auto routes can select different models. Context and output limits depend on the selected model and request.
- [FreeAI JavaScript guide](https://www.freeai.com/free-ai-api-for-javascript) describes authenticated server routes and keeping tokens out of client bundles. It does not establish permission for shared multi-tenant access.
- [FreeAI free API guide](https://www.freeai.com/free-ai-api) describes free tokens, variable availability and HTTP 429 handling. Its claim of no daily or per-minute limit is not a capacity guarantee. No concurrency SLA was established.
- [FreeAI privacy policy](https://www.freeai.com/privacy) says messages go to model providers, some of which may train on them. FreeAI retains chats until deletion and describes separate 90-day analysis records. Review upstream policies before sending private source.
- [Cheaper Inference terms](https://www.cheaperinference.com/legal/terms) govern that service and its APIs. Section 6 requires written permission for shared access through a product or service. FreeAI uses Cheaper Inference sign-in, but the applicability of those terms to the separate FreeAI API has not been confirmed. A free token alone does not establish authorization. The [support form](https://www.cheaperinference.com/support?topic=legal) is the operator's published legal contact.
- [FreeAI agent guide](https://www.freeai.com/agents) documents coding-agent use. Tool support and structured output must be tested on actual routes before advertising them.

## Observed behavior

An unauthenticated GET to the model list returned 401. The documented fixed anonymous test accepted ping and math and returned 200, with different model identities. The math response was correct. These tests do not authorize arbitrary prompts or establish coding quality. No platform credential was available for an authenticated benchmark. No private source was sent.

## Clarification request

Submitted to the operator’s legal support form on 2026-12-29. Reference INQ-000195. Await written clarification before enabling inference. The request was as follows.

> Runium is a development environment. May we use one FreeAI API token server-side to provide bounded, no-charge inference to authenticated Runium users, including commercial use, automated coding tasks and delivery of generated output? Which FreeAI and Cheaper Inference terms apply? Is written authorization or a partner agreement required? Please clarify quotas, concurrency, retention, training, upstream routing and whether free-only usage can be guaranteed without paid fallback.

## Alternatives

- [OpenRouter free models](https://openrouter.ai/collections/free-models/) and [routing](https://openrouter.ai/docs/guides/routing/model-variants/free) document free-only variants. Published free limits are typically 20 requests/minute and 50/day without purchases. Shared deployment rights, privacy and capacity still need review.
- [Gemini API terms](https://ai.google.dev/gemini-api/terms) distinguish paid and unpaid services, including regional and data-use restrictions. Check eligibility and applicable terms before any integration.
- [Groq limits](https://console.groq.com/docs/rate-limits) vary by model and plan. Confirm commercial use, organization limits and data terms before selecting it.
- [Cerebras limits](https://inference-docs.cerebras.ai/support/rate-limits) describe a time-limited trial rather than a recurring free allocation.

No alternative has been enabled. Capacity for 5, 25 or 100 developers cannot be validated without authorized coding measurements. A daily budget of D requests would allow at most D divided by the number of active developers per person, before retries and agent iterations.

## Personal connections

The separate personal-use inquiry was submitted to the [operator](https://www.cheaperinference.com/support?topic=legal) as **INQ-000208**. It asks whether each user may supply their own token through hosted Runium or a private, isolated OmniRoute instance, which terms apply, and whether free requests can incur charges. The earlier shared-platform inquiry INQ-000195 remains separate.

The [FreeAI integrations guide](https://www.freeai.com/docs/integrations) explicitly documents third-party OpenAI-compatible clients and personal tokens. [Settings → API](https://www.freeai.com/settings/api) requires sign-in and lets users create and revoke tokens. The provider's CLI browser login is documented for that CLI. No public OAuth client registration or credential provisioning API for Runium was established.

The [API reference](https://www.freeai.com/docs) lists `auto/coding:free` as zero price and documents model discovery, streaming and optional tool and structured output support. The selected upstream model can change. Published no-request-limit language has no capacity guarantee. A free marker and route name cannot independently establish account billing or guarantee upstream behavior. The [privacy policy](https://www.freeai.com/privacy) warns that model providers may train on inputs. Review the [terms](https://www.cheaperinference.com/legal/terms), particularly section 6, before enabling hosted personal access.

The Runium connection is staged behind two server settings, `FREEAI_PERSONAL_CONNECTION_APPROVED` and `FREEAI_FREE_ROUTE_BILLING_VERIFIED`, both default off. Enable only after written clarification and billing verification. It uses the existing OpenAI compatible adapter and an ephemeral per-tab token sent to Runium for each request. It accepts only the documented coding route and requires an explicit free marker in discovery. Disconnect removes the tab's copy. Revoke the token separately in FreeAI Settings → API to invalidate it at the provider.

This staged path uses Runium's existing direct provider gateway. The private OmniRoute gateway does not yet have tenant-owned provider credential storage or dispatch. Do not enable a shared OmniRoute route for personal tokens. An isolated OmniRoute path, quota synchronization and live billing verification remain open.
