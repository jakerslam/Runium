# Provider model information

Runium's hosted adapters use text streaming and reviewed text proposals.
Native tool calls and structured output are not enabled by these adapters,
even when a provider advertises support.

OpenRouter's catalog supplies context length and supported parameters when
available. The model selector displays reported tool and structured-output
support separately from Runium's adapter limitations. Gemini supplies an
input token limit when available. Other catalogs currently expose only model
identifiers and names in Runium. Missing metadata remains unknown.

Catalog fixture tests verify the mapping. These tests do not establish live
inference or credential validity for an account. Live hosted verification
requires owner-authorized credentials and spending limits. Local Ollama
discovery is handled separately by Local models.
