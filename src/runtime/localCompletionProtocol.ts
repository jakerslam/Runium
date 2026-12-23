export const LOCAL_COMPLETION_MODELS = {
  qwen: {
    id: "onnx-community/Qwen2.5-Coder-0.5B-ONNX",
    revision: "c0bbc5c5a8c86c9aa4e2e6e3cbd23219042b2351",
    label: "Qwen2.5 Coder 0.5B",
    bytes: 507_000_000,
    license: "https://www.apache.org/licenses/LICENSE-2.0",
    dtype: "q8" as const,
    fim: true,
    fimStyle: "qwen" as const,
  },
  starcoder: {
    id: "onnx-community/tiny_starcoder_py-ONNX",
    revision: "9ae1629f0d52e8e9a54b89a748cab0b749e3c54c",
    label: "Tiny StarCoder Python",
    bytes: 386_700_000,
    license: "https://huggingface.co/spaces/bigcode/bigcode-model-license-agreement",
    dtype: "q8" as const,
    fim: true,
  },
  smol: {
    id: "onnx-community/SmolLM2-135M-ONNX",
    revision: "d0ae6834f1df45e0e95b5fdae95e536f9ca7cd3f",
    label: "SmolLM2 base",
    bytes: 140_100_000,
    license: "https://www.apache.org/licenses/LICENSE-2.0",
    dtype: "q8" as const,
    fim: false,
  },
} as const;
export type LocalModel = keyof typeof LOCAL_COMPLETION_MODELS;
export type LocalBackend = "wasm" | "webgpu";
export type LocalDtype = "q4" | "q8" | "fp16" | "q4f16";
export type LocalContext = {
  language: string;
  prefix: string;
  suffix: string;
  tokens: number;
  maxNewTokens?: number;
};
export type LocalWorkerRequest =
  | { type: "load"; model: LocalModel; backend: LocalBackend; download: boolean; dtype?: LocalDtype }
  | { type: "suggest"; id: number; context: LocalContext }
  | { type: "dispose" };
export type LocalWorkerReply =
  | { type: "progress"; loaded: number; total: number; file: string }
  | { type: "ready"; milliseconds: number }
  | { type: "suggestion"; id: number; text: string; milliseconds: number }
  | { type: "error"; message: string; id?: number };

export const LOCAL_COMPLETION_CACHE = "runium-local-completion-v1";

// Limit data sent to the worker even for a very large single line.
export function localContext(source: string, cursor: number, language: string, tokens = 256): LocalContext {
  const budget = Math.max(64, Math.min(1024, tokens));
  const chars = budget * 4;
  return {
    language: language.slice(0, 32),
    prefix: source.slice(Math.max(0, cursor - Math.floor(chars * .75)), cursor),
    suffix: source.slice(cursor, cursor + Math.floor(chars * .25)),
    tokens: budget,
  };
}

export function completionPrompt(context: LocalContext, fim: boolean, style?: "qwen"): string {
  return fim
    ? style === "qwen"
      ? `<|fim_prefix|>${context.prefix}<|fim_suffix|>${context.suffix}<|fim_middle|>`
      : `<fim_prefix>${context.prefix}<fim_suffix>${context.suffix}<fim_middle>`
    : context.prefix;
}

export function cleanLocalSuggestion(text: string, suffix: string): string {
  let result = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").split(/<\|(?:endoftext|fim_(?:prefix|suffix|middle|pad))\|>|<fim_(?:prefix|suffix|middle|pad)>/)[0] ?? "";
  result = result.slice(0, 240);
  if (!result.trim() || result.includes("\0")) return "";
  // Do not repeat text already present after the cursor.
  for (let length = Math.min(result.length, suffix.length, 80); length >= 4; length--) {
    if (result.endsWith(suffix.slice(0, length))) {
      result = result.slice(0, -length);
      break;
    }
  }
  return result;
}

// Suppress obvious repetitions and chat wrappers before displaying inline text.
export function validateLocalSuggestion(text: string, prefix: string): string {
  if (/^\s*(?:```|<\|(?:im_start|im_end)\|>)/.test(text)) return "";
  const line = text.split(/\r?\n/)[0] ?? "";
  if (!line.trim()) return "";
  const lastLine = prefix.split(/\r?\n/).at(-1)?.trim();
  if (lastLine && lastLine.length >= 8 && line.trim().startsWith(lastLine)) return "";
  return line.slice(0, 160);
}
