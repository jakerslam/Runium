import { useEffect, useRef, useSyncExternalStore } from "react";
import { cancelArchiveDownload, getArchiveDownload, subscribeArchiveDownload } from "../../runtime/codeStudioArchiveDownload";

export function ArchiveDownloadDialog() {
  const progress = useSyncExternalStore(subscribeArchiveDownload, getArchiveDownload);
  const ref = useRef<HTMLDialogElement>(null);
  const active = Boolean(progress);
  useEffect(() => {
    const dialog = ref.current;
    if (active && dialog && !dialog.open) dialog.showModal();
    if (!active && dialog?.open) dialog.close();
  }, [active]);
  return <dialog ref={ref} className="archive-download-dialog" aria-labelledby="archive-download-title"
    onCancel={event => { event.preventDefault(); cancelArchiveDownload(); }}>
    <h2 id="archive-download-title">Preparing source ZIP</h2>
    <p role="status">{progress ? `${progress.completed.toLocaleString()} of ${progress.total.toLocaleString()} entries` : ""}</p>
    <p>Secret configuration files are excluded.</p>
    <progress aria-label="Source ZIP progress" value={progress?.completed ?? 0} max={Math.max(progress?.total ?? 0, 1)} />
    <button type="button" onClick={cancelArchiveDownload}>Cancel export</button>
  </dialog>;
}
