import { useEffect, useRef, useState } from "react";

export function ProjectSourcePanel({ visible, load }: { visible: boolean; load: () => Promise<unknown> }) {
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    if (!visible) return;
    let active = true;
    setError("");
    void loader.current().catch(error => { if (active) setError(error instanceof Error ? error.message : "Could not load project source."); });
    return () => { active = false; };
  }, [visible, attempt]);
  return error ? <div role="alert">{error} <button type="button" onClick={() => setAttempt(value => value + 1)}>Retry</button></div>
    : <p role="status">Loading project source…</p>;
}
