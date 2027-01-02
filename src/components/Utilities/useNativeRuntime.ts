import { useEffect, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { nativeExperimentEnabled, excludedNativePath, nativeFiles, acceptObservation } from "../../runtime/developmentProvider";
import type { AuthorizedDevelopmentProvider, DevelopmentSession, RecoveryPlan, WorkspaceInspection as NativeInspection, WorkspacePlan as NativePlan, DevelopmentProcess as NativeProcess, RuntimeTool as ToolInfo } from "../../runtime/developmentProvider";
import type { NativeOperation, WorkspaceFile } from "../../runtime/developmentProvider";

export function useNativeRuntime(project: SandboxProject, update: (fn: (p: SandboxProject) => SandboxProject) => void, checkpoint: () => Promise<unknown>) {
  const enabled = nativeExperimentEnabled();
  const current = useRef(project); current.current = project;
  const client = useRef<import("../../runtime/nativeDevelopmentClient").NativeDevelopmentClient | null>(null);
  const [active, setActive] = useState(false);
  const [paired, setPaired] = useState(false);
  const [workspace, setWorkspace] = useState(false);
  const [mode, setMode] = useState<"checkout" | "copy">("copy");
  const [checkouts, setCheckouts] = useState<{ id: string; label: string }[]>([]);
  const [checkoutReview, setCheckoutReview] = useState<{ id: string; count: number; total: number } | null>(null);
  const [location, setLocation] = useState("");
  const [tools, setTools] = useState<ToolInfo[]>([]);
  const [operations, setOperations] = useState<NativeProcess[]>([]);
  const [inspection, setInspection] = useState<NativeInspection | null>(null);
  const [plan, setPlan] = useState<NativePlan | null>(null);
  const [planFiles, setPlanFiles] = useState<WorkspaceFile[]>([]);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [autoSync, setAutoSync] = useState(false);
  const [nativeChanged, setNativeChanged] = useState(false);
  const [watchUnavailable, setWatchUnavailable] = useState(false);
  const [recoveries, setRecoveries] = useState<string[]>([]);
  const [recovery, setRecovery] = useState<{ id: string; plan: RecoveryPlan } | null>(null);
  const checkpointRef = useRef(checkpoint); checkpointRef.current = checkpoint;
  const sequence = useRef(0);
  const observation = useRef<{ sequence: number; value: DevelopmentSession } | undefined>(undefined);
  const readStatus = async (c: AuthorizedDevelopmentProvider) => {
    const order = ++sequence.current;
    try {
      const value = await c.sessionStatus();
      if (client.current !== c) return;
      const next = acceptObservation(observation.current, { sequence: order, value });
      if (next === observation.current) return;
      observation.current = next;
      setWorkspace(value.workspace); setMode(value.mode ?? "copy"); setLocation(value.location ?? ""); setOperations(value.operations);
      setNativeChanged(value.nativeChanged); setWatchUnavailable(value.watchUnavailable);
      setRecoveries(value.recoveries);
      return value;
    } catch (error) {
      if (client.current === c && order === sequence.current) throw error;
    }
  };
  const preview = operations.find(p => p.kind === "dev" && p.state === "running")?.preview;
  const clear = () => { client.current = null; observation.current = undefined; setPaired(false); setWorkspace(false); setMode("copy"); setCheckouts([]); setCheckoutReview(null); setLocation(""); setTools([]); setOperations([]); setInspection(null); setPlan(null); setAutoSync(false); setNativeChanged(false); setRecoveries([]); setRecovery(null); };
  const run = async (fn: () => Promise<void>, requiresBrowserFiles = true) => {
    setWorking(true); setError("");
    try {
      if (requiresBrowserFiles && current.current.files.some(file => file.unloaded)) throw new Error("Load the full project before using the native runtime.");
      await fn();
    } catch (e) { setError(e instanceof Error ? e.message : "Native operation failed."); }
    finally { setWorking(false); }
  };
  const refresh = async () => {
    const c = client.current; if (!c) return;
    const status = await readStatus(c);
    if (status?.workspace) { const inspected = await c.inspect(); if (client.current === c) setInspection(inspected); }
  };
  useEffect(() => {
    setActive(false);
    return () => { const c = client.current; if (c) void c.disconnect().catch(() => {}); clear(); };
  }, [project.id]);
  useEffect(() => {
    if (!paired) return;
    const tick = () => {
      const c = client.current;
      if (c) void readStatus(c)
        .catch(() => { if (client.current === c) { clear(); setError("Native session disconnected. Pair again to recover."); } });
    };
    const timer = window.setInterval(tick, 4000);
    return () => window.clearInterval(timer);
  }, [paired]);
  useEffect(() => {
    if (!autoSync || !paired || !workspace || working) return;
    const timer = window.setTimeout(() => {
      const c = client.current; if (!c) return;
      const files = nativeFiles(current.current), signature = JSON.stringify(files);
      void (async () => {
        const plan = await c.plan(files);
        if (client.current !== c || JSON.stringify(nativeFiles(current.current)) !== signature) return;
        if (plan.conflicts.length || plan.incoming.length || plan.deletes.length) {
          setAutoSync(false); setError("Automatic sync paused. Review external changes or deletions before syncing."); return;
        }
        if (!plan.writes.length) return;
        await checkpointRef.current();
        if (client.current !== c || JSON.stringify(nativeFiles(current.current)) !== signature) return;
        await c.sync(files, plan.revision, {});
        if (client.current === c) { setNativeChanged(false); await refresh(); }
      })().catch(e => { if (client.current === c) { setAutoSync(false); setError(e instanceof Error ? e.message : "Automatic sync paused."); } });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [autoSync, paired, workspace, working, project.files]);
  const pair = (code: string) => run(async () => {
    if (!enabled) throw new Error("Native execution is disabled.");
    const { NativeDevelopmentClient } = await import("../../runtime/nativeDevelopmentClient");
    const c = new NativeDevelopmentClient(project.id);
    const result = await c.pair(code); client.current = c; setPaired(true); setActive(true); setWorkspace(result.existing);
    setTools((await c.tools()).tools);
    setCheckouts((await c.checkouts().catch(() => ({ checkouts: [] }))).checkouts);
    await refresh();
  });
  const reviewCheckout = (id: string) => run(async () => {
    const manifest = await client.current!.checkoutManifest(id);
    setCheckoutReview({ id, count: manifest.entries.length, total: manifest.total });
  }, false);
  const openCheckout = () => run(async () => {
    if (!checkoutReview || !client.current) return;
    await client.current.checkout(checkoutReview.id);
    setCheckoutReview(null); setAutoSync(false); await refresh();
  }, false);
  const materialize = () => run(async () => {
    const r = await client.current!.materialize(nativeFiles(current.current)); setLocation(r.location); setWorkspace(true); await refresh();
  });
  const inspect = () => run(refresh);
  const reviewRecovery = (id: string) => run(async () => {
    if (client.current) setRecovery({ id, plan: await client.current.recoveryPlan(id) });
  });
  const applyRecovery = () => run(async () => {
    if (!client.current || !recovery || recovery.plan.conflicts.length) return;
    await client.current.recover(recovery.id, recovery.plan.revision);
    setRecovery(null); await refresh();
  });
  const start = (kind: NativeOperation) => run(async () => {
    if (!inspection || !client.current) return;
    await client.current.start(kind, inspection); await refresh();
  });
  const stop = (id: string) => run(async () => { await client.current?.stop(id); await refresh(); });
  const executeTask = async (kind: "build" | "test" | "dev" | "server", signal: AbortSignal) => {
    const c = client.current, inspected = inspection;
    if (!c || !inspected || !workspace) throw new Error("Connect and inspect the native workspace first.");
    signal.throwIfAborted();
    const { id } = await c.start(kind, inspected);
    const abort = () => { void c.stop(id).catch(() => {}); };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
    try {
      for (;;) {
        signal.throwIfAborted();
        const operation = await c.getOperation(id);
        if (!operation) throw new Error("Native operation status is unavailable. Inspect the native panel before retrying.");
        if (operation.state !== "running" || ((kind === "dev" || kind === "server") && operation.ready)) {
          return { ...operation, failed: operation.state !== "running" && operation.exitCode !== 0 };
        }
        await new Promise<void>(resolve => window.setTimeout(resolve, 500));
      }
    } finally {
      signal.removeEventListener("abort", abort);
      if (client.current === c) await refresh();
    }
  };
  const startFullStack = () => run(async () => {
    const c = client.current, inspected = inspection;
    if (!c || !inspected) return;
    const server = await c.start("server", inspected);
    try {
      const deadline = Date.now() + 30000;
      let ready = false;
      while (Date.now() < deadline) {
        const status = await c.sessionStatus(), process = status.operations.find(p => p.id === server.id);
        if (!process || process.state !== "running") throw new Error("Backend failed. Review native process output.");
        if (process.ready) { ready = true; break; }
        await new Promise(resolve => window.setTimeout(resolve, 500));
      }
      if (!ready) throw new Error("Backend did not become healthy.");
      await c.start("dev", inspected);
    } catch (error) { await c.stop(server.id).catch(() => {}); throw error; }
    finally { await refresh(); }
  });
  const stopAll = () => run(async () => {
    const c = client.current; if (!c) return;
    await Promise.all(operations.filter(p => p.state === "running").map(p => c.stop(p.id))); await refresh();
  });
  const reviewSync = () => run(async () => {
    const files = nativeFiles(current.current); const result = await client.current!.plan(files);
    setPlanFiles(files); setChoices({}); setPlan(result);
  });
  const applySync = () => run(async () => {
    const c = client.current; if (!c || !plan) return;
    if (JSON.stringify(nativeFiles(current.current)) !== JSON.stringify(planFiles)) throw new Error("Browser files changed. Review synchronization again.");
    if (plan.conflicts.some(name => !choices[name])) throw new Error("Choose a version for every conflict.");
    const result = await c.sync(planFiles, plan.revision, choices);
    if (JSON.stringify(nativeFiles(current.current)) !== JSON.stringify(planFiles)) throw new Error("Browser changed during sync. Recovery copy: " + result.recovery);
    await checkpoint();
    update(p => {
      if (p.id !== project.id || JSON.stringify(nativeFiles(p)) !== JSON.stringify(planFiles)) return p;
      const old = new Map(p.files.map(f => [f.name, f]));
      const files = result.files.map(f => ({ id: old.get(f.name)?.id ?? crypto.randomUUID(), name: f.name,
        lang: old.get(f.name)?.lang ?? (f.name.endsWith(".html") ? "html" as const : f.name.endsWith(".css") ? "css" as const : "js" as const), content: f.content }));
      return { ...p, files: [...files, ...p.files.filter(f => excludedNativePath(f.name))] };
    });
    setPlan(null); await refresh();
  });
  const disconnect = () => run(async () => { try { await client.current?.disconnect(); } finally { clear(); setActive(false); } });
  const browser = () => { void disconnect(); };
  return { enabled, active, paired, workspace, location, tools, operations, inspection, plan, choices, error, working, autoSync, setAutoSync, nativeChanged, watchUnavailable, recoveries, recovery, reviewRecovery, applyRecovery, cancelRecovery: () => setRecovery(null),
    mode, checkouts, checkoutReview, reviewCheckout, openCheckout, cancelCheckout: () => setCheckoutReview(null),
    preview: preview && /^http:\/\/127\.0\.0\.1:\d+$/.test(preview) ? preview : undefined,
    pair, materialize, inspect, start, executeTask, startFullStack, stop, stopAll, reviewSync, applySync, disconnect, browser,
    choose: (name: string, choice: string) => setChoices(old => ({ ...old, [name]: choice })), cancelPlan: () => setPlan(null) };
}
export type NativeRuntimeController = ReturnType<typeof useNativeRuntime>;
