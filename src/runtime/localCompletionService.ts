import { LOCAL_COMPLETION_CACHE, LOCAL_COMPLETION_MODELS, type LocalBackend, type LocalContext, type LocalModel, type LocalWorkerReply } from "./localCompletionProtocol";

import type { ContextStrategy } from "./studioCompletionContext";

export const LOCAL_COMPLETION_AVAILABLE = import.meta.env.VITE_LOCAL_COMPLETION_EXPERIMENT === "true";

type Settings = { strategy: ContextStrategy; enabled: boolean; automatic: boolean; model: LocalModel; backend: LocalBackend };
type Snapshot = Settings & { status: "idle" | "loading" | "ready" | "error"; downloaded: boolean; progress: number; message: string };
const STORAGE = "runium.local-completion.preferences.v1";
function readSettings(): Settings {
  const defaults: Settings = { strategy: "nearby", enabled: false, automatic: false, model: "starcoder", backend: "wasm" };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "{}") as Partial<Settings>;
    return { strategy: saved.strategy === "expression" || saved.strategy === "declarations" ? saved.strategy : "nearby", enabled: LOCAL_COMPLETION_AVAILABLE && saved.enabled === true, automatic: saved.automatic === true,
      model: saved.model === "smol" || saved.model === "qwen" ? saved.model : "starcoder", backend: saved.backend === "webgpu" ? "webgpu" : "wasm" };
  } catch { return defaults; }
}
let snapshot: Snapshot = { ...readSettings(), status: "idle", downloaded: false, progress: 0, message: "" };
const listeners = new Set<() => void>();
let worker: Worker | null = null;
let loading: Promise<void> | null = null;
let rejectLoad: ((error: Error) => void) | null = null;
let queue: Promise<unknown> = Promise.resolve();
let sequence = 0;
let operation = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const pending = new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();

function update(changes: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...changes };
  const { enabled, automatic, model, backend, strategy } = snapshot;
  try { localStorage.setItem(STORAGE, JSON.stringify({ enabled, automatic, model, backend, strategy })); } catch { /* optional preferences */ }
  listeners.forEach(listener => listener());
}
function stopWorker() {
  clearTimeout(idleTimer);
  worker?.terminate();
  worker = null;
  rejectLoad?.(new Error("Local completion stopped."));
  rejectLoad = null;
  loading = null;
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(new Error("Local completion stopped."));
  }
  pending.clear();
  queue = Promise.resolve();
}
function scheduleIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (pending.size) { scheduleIdle(); return; }
    stopWorker();
    if (snapshot.status === "ready") update({ status: "idle", message: "Model released from memory." });
  }, 120_000);
}
export const localCompletion = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot: () => snapshot,
  setStrategy(strategy: ContextStrategy) { update({ strategy }); },
  setAutomatic(automatic: boolean) { update({ automatic }); },
  configure(model: LocalModel, backend: LocalBackend) {
    operation++;
    stopWorker();
    update({ model, backend, enabled: false, downloaded: false, status: "idle", progress: 0, message: "" });
    void this.checkCache();
  },
  async checkCache() {
    const model = snapshot.model;
    try {
      if (!("caches" in globalThis)) throw new Error("Browser storage is unavailable.");
      const cache = await caches.open(LOCAL_COMPLETION_CACHE);
      const keys = await cache.keys();
      const spec = LOCAL_COMPLETION_MODELS[model];
      const urls = keys.map(key => decodeURIComponent(key.url)).filter(url => url.includes(spec.id) && url.includes(spec.revision));
      const downloaded = ["config.json", "tokenizer.json", "tokenizer_config.json", "model_quantized.onnx"].every(name => urls.some(url => url.endsWith(name)))
        && (model !== "smol" || urls.some(url => url.endsWith("model_quantized.onnx_data")));
      if (snapshot.model === model) update({ downloaded });
    } catch { if (snapshot.model === model) update({ downloaded: false }); }
  },
  disable() {
    operation++;
    stopWorker();
    update({ enabled: false, status: "idle", progress: 0, message: "" });
  },
  async remove() {
    operation++;
    stopWorker();
    update({ enabled: false, status: "idle", progress: 0, message: "" });
    try {
      if (!("caches" in globalThis)) throw new Error("Browser storage is unavailable.");
      await caches.delete(LOCAL_COMPLETION_CACHE);
      update({ downloaded: false, message: "Downloaded models removed." });
    } catch (error) { update({ message: error instanceof Error ? error.message : "Could not remove model." }); }
  },
  async enable(download: boolean) {
    if (!LOCAL_COMPLETION_AVAILABLE) return;
    const currentOperation = ++operation;
    try {
      await ensureReady(download);
      if (currentOperation !== operation) return;
      update({ enabled: true, message: "Local completion is ready." });
      scheduleIdle();
    } catch (error) {
      if (currentOperation !== operation) return;
      stopWorker();
      update({ enabled: false, status: "error", message: error instanceof Error ? error.message : "Could not initialize local completion." });
    }
  },
  async suggest(context: LocalContext, signal: AbortSignal): Promise<string> {
    if (!LOCAL_COMPLETION_AVAILABLE || !snapshot.enabled || signal.aborted) return "";
    const task = queue.catch(() => undefined).then(async () => {
      if (!LOCAL_COMPLETION_AVAILABLE || !snapshot.enabled || signal.aborted) return "";
      await ensureReady(false);
      if (!worker || signal.aborted || !snapshot.enabled) return "";
      const id = ++sequence;
      const result = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
          stopWorker();
          update({ status: "error", message: "Local completion timed out." });
          reject(new Error("Local completion timed out."));
        }, 30_000);
        pending.set(id, { resolve, reject, timer });
        worker!.postMessage({ type: "suggest", id, context });
      });
      scheduleIdle();
      return signal.aborted ? "" : result;
    });
    queue = task.catch(() => undefined);
    return task.catch(() => "");
  },
};

async function ensureReady(download: boolean): Promise<void> {
  if (snapshot.status === "ready" && worker) return Promise.resolve();
  if (loading) return loading;
  if (typeof Worker === "undefined" || !("caches" in globalThis)) return Promise.reject(new Error("Local completion requires workers and browser storage."));
  if (snapshot.backend === "webgpu" && !("gpu" in navigator)) return Promise.reject(new Error("WebGPU is unavailable. Select CPU (WASM)."));
  const currentOperation = operation;
  if (snapshot.backend === "webgpu") {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    if (!gpu || !await gpu.requestAdapter()) throw new Error("No WebGPU adapter is available. Select CPU (WASM).");
  }
  if (download && navigator.storage?.estimate) {
    const { quota, usage } = await navigator.storage.estimate();
    if (quota !== undefined && usage !== undefined && quota - usage < LOCAL_COMPLETION_MODELS[snapshot.model].bytes * 1.1)
      throw new Error("Insufficient browser storage for this model.");
  }
  if (currentOperation !== operation) throw new Error("Local completion stopped.");
  if (loading) return loading;
  update({ status: "loading", progress: 0, message: download ? "Downloading model…" : "Loading cached model…" });
  const current = new Worker(new URL("./localCompletion.worker.ts", import.meta.url), { type: "module" });
  worker = current;
  loading = new Promise<void>((resolve, reject) => {
    rejectLoad = reject;
    const fail = (message: string) => {
      if (worker !== current) return;
      rejectLoad = null;
      stopWorker();
      update({ status: "error", message });
      reject(new Error(message));
    };
    current.onerror = () => fail("The local model worker could not start.");
    current.onmessage = (event: MessageEvent<LocalWorkerReply>) => {
      if (worker !== current) return;
      const message = event.data;
      if (message.type === "progress") {
        update({ progress: message.total ? Math.min(99, Math.round(message.loaded / message.total * 100)) : 0, message: `Loading ${message.file.split("/").at(-1) ?? "model"}…` });
      } else if (message.type === "ready") {
        rejectLoad = null;
        loading = null;
        update({ status: "ready", progress: 100, message: `Initialized in ${Math.round(message.milliseconds)} ms.` });
        void localCompletion.checkCache();
        resolve();
      } else if (message.type === "suggestion" || (message.type === "error" && message.id !== undefined)) {
        const id = message.id!;
        const request = pending.get(id);
        if (!request) return;
        clearTimeout(request.timer);
        pending.delete(id);
        if (message.type === "suggestion") request.resolve(message.text);
        else request.reject(new Error(message.message));
      } else if (message.type === "error") fail(message.message);
    };
    current.postMessage({ type: "load", model: snapshot.model, backend: snapshot.backend, download });
  });
  return loading;
}
