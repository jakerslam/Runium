/// <reference lib="webworker" />
import { env, pipeline, type TextGenerationPipeline } from "@huggingface/transformers";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import wasmFactory from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import gpuWasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import gpuFactory from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import { cleanLocalSuggestion, completionPrompt, LOCAL_COMPLETION_CACHE, LOCAL_COMPLETION_MODELS, type LocalModel, type LocalWorkerReply, type LocalWorkerRequest } from "./localCompletionProtocol";

let generator: TextGenerationPipeline | null = null;
let selected: LocalModel = "starcoder";
let busy = false;
const reply = (message: LocalWorkerReply) => self.postMessage(message);
env.allowLocalModels = true;
env.useBrowserCache = true;
env.useFSCache = false;
env.useWasmCache = false;
env.cacheKey = LOCAL_COMPLETION_CACHE;

self.onmessage = async (event: MessageEvent<LocalWorkerRequest>) => {
  const request = event.data;
  try {
    if (request.type === "dispose") {
      await generator?.dispose();
      generator = null;
      return;
    }
    if (request.type === "load") {
      const started = performance.now();
      selected = request.model;
      env.allowLocalModels = !request.download;
      env.allowRemoteModels = request.download;
      const spec = LOCAL_COMPLETION_MODELS[selected];
      const gpu = request.backend === "webgpu";
      const wasm = env.backends.onnx.wasm;
      if (wasm) {
        wasm.numThreads = 1;
        wasm.wasmPaths = {
          wasm: new URL(gpu ? gpuWasmUrl : wasmUrl, self.location.href).href,
          mjs: new URL(gpu ? gpuFactory : wasmFactory, self.location.href).href,
        };
      }
      generator = await pipeline("text-generation", spec.id, {
        revision: spec.revision,
        device: request.backend,
        dtype: request.dtype ?? spec.dtype,
        local_files_only: !request.download,
        progress_callback: progress => {
          if (progress.status === "progress") reply({ type: "progress", loaded: progress.loaded, total: progress.total, file: progress.file });
        },
      });
      reply({ type: "ready", milliseconds: performance.now() - started });
      return;
    }
    if (!generator || busy) throw new Error("Local model is not ready.");
    busy = true;
    const started = performance.now();
    const spec = LOCAL_COMPLETION_MODELS[selected];
    const context = request.context;
    const tokenizer = generator.tokenizer;
    const prefixTokens = tokenizer.encode(context.prefix, { add_special_tokens: false });
    const suffixTokens = tokenizer.encode(context.suffix, { add_special_tokens: false });
    const prefix = prefixTokens.length ? tokenizer.decode(prefixTokens.slice(-Math.floor(context.tokens * .75)), { skip_special_tokens: false }) : "";
    const suffix = suffixTokens.length ? tokenizer.decode(suffixTokens.slice(0, Math.floor(context.tokens * .25)), { skip_special_tokens: false }) : "";
    const prompt = completionPrompt({ ...context, prefix, suffix }, spec.fim && Boolean(suffix), selected === "qwen" ? "qwen" : undefined);
    const output = await generator(prompt, { max_new_tokens: Math.max(1, Math.min(24, context.maxNewTokens ?? 8)), do_sample: false, return_full_text: false });
    const first = output[0];
    const text = first && "generated_text" in first && typeof first.generated_text === "string" ? first.generated_text : "";
    reply({ type: "suggestion", id: request.id, text: cleanLocalSuggestion(text, context.suffix), milliseconds: performance.now() - started });
  } catch (error) {
    reply({ type: "error", message: error instanceof Error ? error.message : "Local model failed.", ...("id" in request ? { id: request.id } : {}) });
  } finally {
    busy = false;
  }
};
