import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Camera } from "lucide-react";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";
import { isThumbnailImage, loadProjectThumbnail, updateProjectThumbnail } from "./codePlaygroundStorage";
import { PanelOverflowMenu } from "./CodeStudioPanelPrimitives";
import { studioConfirm } from "./RuniumDialog";
import type { SandboxProject } from "./codePlaygroundHelpers";

type PreviewMeta = { project: SandboxProject; runId: string };
export function PreviewThumbnailMenu({ projectId, frameRef, metaRef, token, srcDoc, revision, native, children }: {
  projectId: string; frameRef: RefObject<HTMLIFrameElement | null>; metaRef: RefObject<PreviewMeta | null>;
  token: string; srcDoc: string; revision: number; native: boolean; children: ReactNode;
}) {
  const [enabled, setEnabled] = useState(false);
  const [notice, setNotice] = useState("");
  const enabledRef = useRef(false);
  const pending = useRef<{ requestId: string; runId: string; revision: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const meta = metaRef.current;
      if (!enabledRef.current || native || !meta || meta.project.id !== projectId || !frameRef.current?.contentWindow) return;
      void studioProjectRevisionId(meta.project).then(async revision => {
        const previous = await loadProjectThumbnail(projectId);
        if (!previous?.automatic || previous.revision === revision || metaRef.current?.runId !== meta.runId || !enabledRef.current) return;
        const requestId = crypto.randomUUID();
        pending.current = { requestId, revision, runId: meta.runId };
        frameRef.current?.contentWindow?.postMessage({ type: "lycium-preview-thumbnail", token, requestId }, "*");
      }).catch(() => setNotice("Thumbnail storage is unavailable."));
    }, 1500);
  }, [frameRef, metaRef, native, projectId, token]);
  useEffect(() => {
    let cancelled = false;
    enabledRef.current = false; setEnabled(false); setNotice(""); pending.current = null;
    const syncPreference = () => {
      void loadProjectThumbnail(projectId).then(record => {
        if (cancelled) return;
        enabledRef.current = Boolean(record?.automatic); setEnabled(enabledRef.current);
        if (enabledRef.current) schedule(); else clearTimeout(timer.current);
      }).catch(() => { if (!cancelled) setNotice("Thumbnail storage is unavailable."); });
    };
    syncPreference();
    window.addEventListener("focus", syncPreference);
    return () => { cancelled = true; window.removeEventListener("focus", syncPreference); clearTimeout(timer.current); };
  }, [projectId, schedule]);
  useEffect(() => {
    const frame = frameRef.current;
    frame?.addEventListener("load", schedule);
    if (enabledRef.current) schedule();
    return () => { frame?.removeEventListener("load", schedule); clearTimeout(timer.current); };
  }, [frameRef, schedule, srcDoc, revision]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const request = pending.current;
      if (event.source !== frameRef.current?.contentWindow || !request || !enabledRef.current
        || event.data?.source !== "lycium-playground" || event.data?.token !== token
        || event.data?.type !== "preview-thumbnail" || event.data?.requestId !== request.requestId
        || metaRef.current?.runId !== request.runId || !isThumbnailImage(event.data.image)) return;
      pending.current = null;
      const image = event.data.image as string;
      void updateProjectThumbnail(projectId, previous => previous?.automatic
        ? { ...previous, image, revision: request.revision } : previous)
        .then(() => setNotice("Thumbnail updated locally."))
        .catch(() => setNotice("Thumbnail could not be saved. The previous image was kept."));
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [frameRef, metaRef, projectId, token]);
  const toggle = async () => {
    const next = !enabledRef.current;
    if (next && !await studioConfirm("Automatically capture this project's preview locally after successful renders? Screenshots may include private content. Form values are excluded. Enable only for projects with non-sensitive content.", "Enable automatic thumbnails")) return;
    try {
      await updateProjectThumbnail(projectId, previous => ({ ...previous, id: projectId, automatic: next }));
      enabledRef.current = next; setEnabled(next); pending.current = null;
      setNotice(next ? "Automatic capture enabled for this project." : "Automatic capture disabled.");
      if (next) schedule(); else clearTimeout(timer.current);
    } catch { setNotice("Thumbnail preference could not be saved."); }
  };
  return <> <PanelOverflowMenu label="Preview tools and settings">
    <button type="button" className="cs-panel-overflow-item" aria-pressed={enabled} disabled={native}
      onClick={() => { void toggle(); }}><Camera size={13} />{enabled ? "Disable automatic thumbnails" : "Enable automatic thumbnails"}</button>
    {notice && !/could not|unavailable/i.test(notice) && <span role="status" className="cs-panel-overflow-item">{notice}</span>}
    {children}
  </PanelOverflowMenu>
  {notice && /could not|unavailable/i.test(notice) && <span role="status" className="rn-preview-thumbnail-notice">{notice}</span>}
  </>;
}
