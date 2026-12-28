import { useState } from "react";
import type { DevelopmentTask } from "../../runtime/coordination/model";
import { LocalCoordinationProvider } from "../../runtime/coordination/providers";
import { parseFrictionReference } from "../../runtime/coordination/taskFrictionReferences";

export function TaskFrictionLinks({ task, onUpdated }: {
  task: DevelopmentTask;
  onUpdated: (task: DevelopmentTask) => void;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const links = task.frictionReferences ?? [];
  async function save(next: typeof links) {
    setBusy(true);
    setError("");
    try {
      const updated = await new LocalCoordinationProvider(task.projectId).updateTask(task.id, {
        expectedRevision: task.revision, frictionReferences: next,
      });
      onUpdated(updated);
      setUrl("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save the link."); }
    finally { setBusy(false); }
  }
  return <section className="dc-detail-section" aria-label="Runium friction links">
    <h3>Runium friction</h3>
    {links.map(link => <p key={link.issueNumber}>
      <a href={link.url} target="_blank" rel="noreferrer">Runium issue #{link.issueNumber}</a>{" "}
      <button type="button" className="dc-btn" disabled={busy} onClick={() => void save(links.filter(item => item.issueNumber !== link.issueNumber))}>Remove</button>
    </p>)}
    <form onSubmit={event => {
      event.preventDefault();
      try {
        const link = parseFrictionReference(url);
        if (!links.some(item => item.issueNumber === link.issueNumber)) void save([...links, link]);
        else setError("This issue is already linked.");
      } catch (reason) { setError(reason instanceof Error ? reason.message : "Invalid issue URL."); }
    }}>
      <label>Runium issue URL <input type="url" value={url} onChange={event => setUrl(event.target.value)} required/></label>
      <button type="submit" className="dc-btn" disabled={busy || !url.trim()}>Link issue</button>
    </form>
    {error && <p role="status">{error}</p>}
  </section>;
}
