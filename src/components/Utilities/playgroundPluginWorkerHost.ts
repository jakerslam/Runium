import { DEFAULT_PLUGIN_TIMEOUT_MS } from "./playgroundPlugins";

export interface IsolatedWorkerOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  label: string;
}

/**
 * Run a single request in a dedicated Web Worker with strict timeout and AbortSignal termination.
 * Terminating the worker immediately aborts CPU-bound or stalled plugin execution.
 */
export function runIsolatedWorkerTask<TReq, TRes extends { error?: string }>(
  createWorker: () => Worker,
  request: TReq,
  options: IsolatedWorkerOptions,
): Promise<TRes> {
  const { timeoutMs = DEFAULT_PLUGIN_TIMEOUT_MS, signal, label } = options;
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException(`${label} aborted.`, "AbortError"));
  }
  return new Promise<TRes>((resolve, reject) => {
    const worker = createWorker();
    let settled = false;
    const finish = () => {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
      return true;
    };
    const onAbort = () => {
      if (!finish()) return;
      reject(signal?.reason ?? new DOMException(`${label} aborted.`, "AbortError"));
    };
    const timer = setTimeout(() => {
      if (!finish()) return;
      reject(new Error(`${label} timed out after ${timeoutMs} ms.`));
    }, timeoutMs);
    signal?.addEventListener("abort", onAbort, { once: true });
    worker.onmessage = (event: MessageEvent<TRes>) => {
      if (!finish()) return;
      if (event.data?.error) reject(new Error(event.data.error));
      else resolve(event.data);
    };
    worker.onerror = (event) => {
      if (!finish()) return;
      reject(new Error(event.message ? `${label} worker failed: ${event.message}` : `${label} worker failed.`));
    };
    worker.postMessage(request);
  });
}

/** Defense-in-depth inside plugin workers: block network and dynamic script loading APIs. */
export function lockdownPluginWorkerGlobals(scope: Record<string, unknown>): void {
  const blocked = (name: string) => () => {
    throw new Error(`${name} is disabled in the isolated plugin worker.`);
  };
  for (const api of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts"]) {
    if (api in scope) {
      try {
        Object.defineProperty(scope, api, { value: blocked(api), writable: false, configurable: false });
      } catch {
        try { scope[api] = blocked(api); } catch { /* ignore non-configurable */ }
      }
    }
  }
}
