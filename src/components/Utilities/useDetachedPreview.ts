import { useCallback, useEffect, useRef } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { buildSandboxedSrcDoc } from "./codePlaygroundHelpers";
import { preparePlaygroundProject } from "./playgroundPipeline";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { readStudioPreviewStorage, commitStudioPreviewStorage, PreviewStorageConflictError } from "../../runtime/codeStudioPreviewStorage";
import { browserPathForRoute } from "../../utils/courseRouting";

const tokenKey = (projectId: string) => "runium.detached-preview.v1:" + projectId;
function getToken(projectId: string, create = false): string | null {
  try {
    const existing = localStorage.getItem(tokenKey(projectId));
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    if (!create) return null;
    const token = crypto.randomUUID();
    localStorage.setItem(tokenKey(projectId), token);
    return token;
  } catch { return null; }
}

/** The preview host owns its sandbox. Only the project-specific host channel
 * receives compiled documents; the sandbox never receives the channel token. */
export function useDetachedPreview(target: SandboxProject, autoRun: boolean, runKey: number, debounceMs: number) {
  const targetRef = useRef(target);
  targetRef.current = target;
  const channelRef = useRef<{ id: string; channel: BroadcastChannel } | null>(null);
  const generation = useRef(0);
  const lastRunKey = useRef(runKey);
  const update = useCallback(async () => {
    const connection = channelRef.current;
    if (!connection) return;
    const project = targetRef.current;
    if (connection.id !== project.id) return;
    const sequence = ++generation.current;
    try {
      const compiled = await compileSandboxProject(await preparePlaygroundProject(project));
      if (sequence !== generation.current || channelRef.current !== connection) return;
      const previewToken = crypto.randomUUID();
      const generated = buildSandboxedSrcDoc(compiled, previewToken, {
        projectId: project.id, values: readStudioPreviewStorage(project.id), instanceId: previewToken,
      });
      connection.channel.postMessage({ type: "document", srcDoc: generated.srcDoc, title: project.name, previewToken, projectId: project.id });
    } catch (error) {
      if (sequence === generation.current && channelRef.current === connection)
        connection.channel.postMessage({ type: "error", message: error instanceof Error ? error.message : "Compilation failed" });
    }
  }, []);
  const connect = useCallback((id: string, token: string) => {
    if (channelRef.current?.id === id) return;
    channelRef.current?.channel.close();
    generation.current++;
    const channel = new BroadcastChannel("runium.detached-preview.v1:" + token);
    channelRef.current = { id, channel };
    channel.onmessage = event => {
      if (event.data?.type === "request") void update();
      if (event.data?.type === "ping") channel.postMessage({ type: "present" });
      if (event.data?.type === "storage" && event.data.projectId === id && Number.isSafeInteger(event.data.revision)) {
        void (async () => {
          let ok = false, conflict = false;
          try { await commitStudioPreviewStorage(id, event.data.values, event.data.base); ok = true; } catch (error) { conflict = error instanceof PreviewStorageConflictError; }
          channel.postMessage({ type: "storage-result", revision: event.data.revision, previewToken: event.data.previewToken, runtimeNonce: event.data.runtimeNonce, ok, conflict });
        })();
      }
    };
    channel.postMessage({ type: "ready" });
  }, [update]);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const token = getToken(target.id);
    if (token) connect(target.id, token);
    return () => {
      generation.current++;
      channelRef.current?.channel.close();
      channelRef.current = null;
    };
  }, [target.id, connect]);
  useEffect(() => {
    const manualRun = lastRunKey.current !== runKey;
    lastRunKey.current = runKey;
    if (!autoRun && !manualRun) return;
    const timer = window.setTimeout(() => { void update(); }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [target, autoRun, runKey, debounceMs, update]);
  const open = useCallback(() => {
    if (!("BroadcastChannel" in window)) return;
    const token = getToken(targetRef.current.id, true);
    if (!token) return;
    // Open synchronously to preserve browser popup permission.
    window.open(browserPathForRoute("/live-preview.html") + "#" + token, "_blank");
    connect(targetRef.current.id, token);
    void update();
  }, [connect, update]);
  return open;
}
