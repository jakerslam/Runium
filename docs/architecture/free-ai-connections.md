# Free AI connections

The connection picker offers personal OpenRouter Free, Groq and Gemini setup.
OpenRouter supports its official PKCE authorization flow or a pasted API key.
The verifier and returned key remain in memory for the tab session. Disconnect
clears the local key; revoke it in OpenRouter settings to revoke it upstream.

OpenRouter Free selects the free router or a named free variant. The server
sets the provider price ceiling to zero and removes fallback model lists and
plugins at dispatch. Availability and account limits remain controlled by
OpenRouter. The free route can send project context to third party providers;
review their data policies before sharing private source.

Groq and Gemini use existing direct provider adapters. Their developer tiers
depend on account and model. These connections can incur charges on paid
accounts and the UI discloses that before connecting. Gemini free tier data
terms differ from paid tier terms. See [Groq limits](https://console.groq.com/docs/rate-limits)
and [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing).

Built in OmniRoute remains visible only when the private gateway reports
authorized routes. A fresh installation may have none. This change does not
activate shared inference or provide a new credential store. Personal
connections are scoped to the current tab, not shared with other users.

## Verification

The free routing policy has deterministic tests. A real OpenRouter account
consent and inference test requires an authorized account. The production
gateway also requires verified hosting, identity, hard input limits and
provider billing controls. See OmniRoute's acquisition register for the
release gates and owner setup steps.

The [setup screenshot](../quality/evidence/free-ai/openrouter-personal-setup.png)
shows the browser fixture. The browser test simulates provider consent,
key exchange and streaming. The full unit suite and production build passed
locally; this does not verify a real OpenRouter account or a production route.
