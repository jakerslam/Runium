# Native Local AI

Vibe Code supports Ollama Local, API keys and external MCP agents. Local chat uses a separately paired loopback bridge and the existing conversation, attachments and rendering. Local model output is conversational only. It cannot execute terminal commands or create applicable proposals.

## Setup

1. Install and start [Ollama](https://ollama.com/download).
2. Install a local completion model with Ollama, or select a catalog download after pairing.
3. With Node 24 and repository dependencies installed, run `node mcp/companion.mjs local-ai`. For a packaged companion, install the [private local tarball](../architecture/mcp-package.md) and run `runium-mcp local-ai`.
4. Open Vibe Code → Connect a model → Local AI. Paste the terminal pairing code, select an installed model, and choose Use local model.
5. Attach files explicitly through the composer. Disconnect in Local AI settings or stop the bridge to revoke access.

The pairing code expires after ten minutes and can be used once. Sessions expire after an hour. Restart the bridge if the code expires. The browser may ask for local-network permission. The bridge listens on 127.0.0.1:43128 and connects to Ollama at 127.0.0.1:11434. MCP workspace pairing is independent. For a development origin outside the defaults, set `RUNIUM_MCP_ORIGINS` to the exact trusted origin before starting the bridge.

## Architecture and boundaries

The browser sends selected context and conversation history to the paired bridge. The bridge validates the origin, host and session, checks Ollama version and model metadata, and forwards only approved operations to the fixed local runtime. It rejects cloud names and remote metadata and requires a locally reported GGUF or Safetensors completion model with architecture metadata. A compromised local runtime remains outside this trust boundary. No general proxy or shell is exposed. Credentials and session tokens remain in tab memory. Existing conversation persistence still applies to messages.

Downloads are explicit, limited to the listed Qwen catalog, and use Ollama's verified pull API with insecure mode disabled. Registry access is required for downloads. Sizes and home-volume free space are estimates and the Ollama model store may be on another volume. Removing or unloading a model affects the shared Ollama runtime and requires confirmation. Review model licenses before use.

Inference is serialized, bounded by context and response settings, cancellable and limited to three minutes. Models stay loaded for two minutes after a request. The bridge reports OS, architecture, cores, estimated available memory, and home-volume free disk. macOS estimates include reclaimable inactive pages. Linux uses MemAvailable where available. GPU availability is unknown. The memory estimate reserves headroom and cannot predict GPU allocation, cache use or responsiveness. Optional calibration measures first visible output, approximate throughput, free memory and browser frame gaps. Results are keyed by runtime version, model digest and context in local storage. Recommendations exclude calibrated models below 8 tokens per second or above 8 seconds to first output. These thresholds are heuristics.

## Runtime assessment

| Runtime | Assessment |
| --- | --- |
| [Ollama API](https://docs.ollama.com/api/chat) | Implemented. Tags, show, streaming chat, pull, generate and delete are available through the local API. [Pull](https://docs.ollama.com/api/pull) supports streamed progress. Native platform support and catalog reduce setup effort. |
| [llama.cpp server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md) | GGUF and OpenAI-compatible streaming offer flexibility and hardware controls. A future adapter needs explicit server identity, model metadata and lifecycle capability mapping. |
| [LM Studio](https://lmstudio.ai/docs/developer/rest) | Desktop model management and local REST interfaces offer a graphical workflow. A future adapter needs version and license review, discovery, and separately authorized lifecycle operations. |

The bridge interface can be extended with another fixed adapter. Neither secondary runtime has been benchmarked or integrated. Runtime and model licenses remain the responsibility of their distributors and users. Browser-local completion remains separate and its public experiment remains disabled.

## Verification and limits

See [benchmark findings](benchmark.md) and [raw conversation results](benchmark.json). Local chat works without an API key. The tested model does not justify automatic proposals. No automatic remote fallback occurs. Model selection is based on a conservative memory estimate, with optional manual calibration. Hardware recommendations are provisional.
