import type { ExecuteResult, Executor, ResolvedProvider } from "@cloudflare/codemode/browser";

export const CODE_MODE_LIMITS = Object.freeze({
  durationMs: 10_000, calls: 32, parallel: 4, inputChars: 32_000,
  outputChars: 128_000, toolResultChars: 48_000, failures: 6, readChars: 512_000,
});

// Runs only inside a dedicated worker in an opaque-origin sandbox. The iframe
// owns the worker so even synchronous infinite loops can be terminated.
function workerMain() {
  const scope = self as unknown as {
    postMessage(message: unknown): void;
    addEventListener(type: string, listener: (event: MessageEvent) => void): void;
  };
  const send = scope.postMessage.bind(scope);
  const listen = scope.addEventListener.bind(scope);
  const pending = new Map<number, { resolve(value: unknown): void; reject(error: Error): void }>();
  let next = 0;
  let logChars = 0;
  const logs: string[] = [];
  const log = (...values: unknown[]) => {
    const line = values.map(value => { try { return typeof value === "string" ? value : JSON.stringify(value) ?? String(value); } catch { return "[unprintable]"; } }).join(" ").slice(0, 1000);
    if (logs.length < 50 && logChars + line.length <= 8000) { logs.push(line); logChars += line.length; }
  };
  // Remove worker creation and network entry points before evaluating a plan.
  // CSP on the opaque frame also denies connections and external scripts.
  for (const key of ["Worker", "SharedWorker", "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "importScripts", "postMessage"]) {
    try { Object.defineProperty(scope, key, { value: undefined, writable: false, configurable: false }); } catch { /* CSP remains active. */ }
  }
  const consoleProxy = Object.freeze({ log, warn: log, error: log, info: log });
  listen("message", (event: MessageEvent) => {
    const data = event.data;
    if (data?.type === "reply") {
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      if (data.error) entry.reject(new Error(data.error)); else entry.resolve(data.value);
      return;
    }
    if (data?.type !== "start") return;
    const providers = data.providers.map((provider: { name: string; names: string[] }) => Object.freeze(Object.fromEntries(
      provider.names.map(name => [name, (...args: unknown[]) => new Promise((resolve, reject) => {
        const id = next++;
        pending.set(id, { resolve, reject });
        send({ type: "call", id, provider: provider.name, name, args });
      })])
    )));
    Promise.resolve().then(() => {
      // Evaluation is confined to this disposable worker.
      const fn = new Function("console", ...data.providers.map((p: { name: string }) => p.name), '"use strict"; return (' + data.code + ')');
      const plan = fn(consoleProxy, ...providers);
      if (typeof plan !== "function") throw new Error("Expected an async function.");
      return plan();
    }).then(result => {
      const serialized = JSON.stringify(result ?? null);
      if (serialized.length > data.outputLimit) throw new Error("Result exceeds output limit.");
      send({ type: "done", result: JSON.parse(serialized), logs });
    }).catch(error => send({ type: "done", error: String(error?.message ?? error).slice(0, 500), logs }));
  });
}

function frameMain() {
  let worker: Worker | undefined;
  let url: string | undefined;
  const stop = () => { worker?.terminate(); worker = undefined; if (url) URL.revokeObjectURL(url); };
  window.addEventListener("message", event => {
    if (event.source !== parent) return;
    if (event.data?.type === "stop") { stop(); return; }
    if (event.data?.type === "reply") { worker?.postMessage(event.data); return; }
    if (event.data?.type !== "start" || worker) return;
    try {
      url = URL.createObjectURL(new Blob([event.data.workerSource], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = message => parent.postMessage(message.data, "*");
      worker.onerror = () => parent.postMessage({ type: "done", error: "Sandbox worker failed." }, "*");
      worker.postMessage(event.data.plan);
    } catch { parent.postMessage({ type: "done", error: "Sandbox worker unavailable." }, "*"); }
  });
  parent.postMessage({ type: "ready" }, "*");
}

type Provider = { name: string; fns: Record<string, (...args: unknown[]) => Promise<unknown>> };
const size = (value: unknown) => JSON.stringify(value ?? null).length;

export class RuniumWorkerExecutor implements Executor {
  constructor(private options: { signal: AbortSignal; isCurrent(): boolean; onCall?(name: string, outcome: string): void; durationMs?: number }) {}
  execute(code: string, providersOrFns: ResolvedProvider[] | Record<string, (...args: unknown[]) => Promise<unknown>>): Promise<ExecuteResult> {
    const providers: Provider[] = Array.isArray(providersOrFns) ? providersOrFns : [{ name: "codemode", fns: providersOrFns }];
    if (typeof document === "undefined" || code.length > CODE_MODE_LIMITS.inputChars || !this.options.isCurrent() || this.options.signal.aborted)
      return Promise.resolve({ result: undefined, error: "Execution unavailable or input exceeds limits." });
    if (providers.some(p => !/^[a-zA-Z_$][\w$]*$/.test(p.name) || p.name === "console"))
      return Promise.resolve({ result: undefined, error: "Invalid provider name." });
    return new Promise(resolve => {
      const frame = document.createElement("iframe");
      frame.hidden = true;
      frame.setAttribute("sandbox", "allow-scripts");
      const csp = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";
      frame.srcdoc = '<meta http-equiv="Content-Security-Policy" content="' + csp + '"><script>(' + frameMain.toString() + ')()<\/script>';
      let settled = false, calls = 0, active = 0, failures = 0, readChars = 0;
      const finish = (result: ExecuteResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer); clearInterval(validity);
        window.removeEventListener("message", receive);
        this.options.signal.removeEventListener("abort", cancel);
        frame.contentWindow?.postMessage({ type: "stop" }, "*");
        frame.remove();
        resolve(result);
      };
      const cancel = () => finish({ result: undefined, error: "Execution cancelled." });
      const reply = (id: number, value?: unknown, error?: string) => {
        if (!settled) frame.contentWindow?.postMessage({ type: "reply", id, value, error }, "*");
      };
      const receive = async (event: MessageEvent) => {
        if (event.source !== frame.contentWindow || settled || !event.data || typeof event.data !== "object") return;
        const data = event.data;
        if (!this.options.isCurrent() || this.options.signal.aborted) { cancel(); return; }
        if (data.type === "ready") {
          frame.contentWindow?.postMessage({ type: "start", workerSource: "(" + workerMain.toString() + ")()", plan: {
            type: "start", code, outputLimit: CODE_MODE_LIMITS.outputChars,
            providers: providers.map(p => ({ name: p.name, names: Object.keys(p.fns) }))
          } }, "*");
        } else if (data.type === "done") {
          try {
            if (size(data.result) > CODE_MODE_LIMITS.outputChars) throw new Error();
            finish({ result: data.result, error: typeof data.error === "string" ? data.error.slice(0, 500) : undefined,
              logs: Array.isArray(data.logs) ? data.logs.filter((x: unknown) => typeof x === "string").slice(0, 50).map((x: string) => x.slice(0, 1000)) : [] });
          } catch { finish({ result: undefined, error: "Invalid or oversized result." }); }
        } else if (data.type === "call") {
          if (!Number.isSafeInteger(data.id)) return;
          if (++calls > CODE_MODE_LIMITS.calls || failures >= CODE_MODE_LIMITS.failures) { finish({ result: undefined, error: "Tool budget exceeded." }); return; }
          const provider = providers.find(p => p.name === data.provider);
          const fn = provider && Object.hasOwn(provider.fns, data.name) ? provider.fns[data.name] : undefined;
          try {
            if (!fn || !Array.isArray(data.args) || data.args.length !== 1 || size(data.args) > CODE_MODE_LIMITS.inputChars || active >= CODE_MODE_LIMITS.parallel) throw new Error("Tool unavailable or budget exceeded.");
            active++;
            try {
              const value = await fn(...data.args);
              if (settled || !this.options.isCurrent() || this.options.signal.aborted) { cancel(); return; }
              const length = size(value);
              readChars += length;
              if (length > CODE_MODE_LIMITS.toolResultChars || readChars > CODE_MODE_LIMITS.readChars) throw new Error("Tool result exceeds read budget.");
              this.options.onCall?.(String(data.name), "completed");
              reply(data.id, value);
            } finally { active--; }
          } catch (error) {
            failures++;
            this.options.onCall?.(String(data.name).slice(0, 80), "failed");
            reply(data.id, undefined, error instanceof Error ? error.message.slice(0, 300) : "Tool failed.");
          }
        }
      };
      const timer = setTimeout(() => finish({ result: undefined, error: "Execution timed out." }), Math.min(this.options.durationMs ?? CODE_MODE_LIMITS.durationMs, CODE_MODE_LIMITS.durationMs));
      const validity = setInterval(() => { if (!this.options.isCurrent()) cancel(); }, 100);
      window.addEventListener("message", receive);
      this.options.signal.addEventListener("abort", cancel, { once: true });
      document.body.appendChild(frame);
    });
  }
}
