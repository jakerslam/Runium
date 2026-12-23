"use client";
import "./studioBetaGuide.css";
import React, { useEffect, useRef } from "react";
export function StudioBetaGuide({ close, connections }: { close(): void; connections(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} className="runium-beta-guide" aria-labelledby="runium-guide-title" onCancel={e => { e.preventDefault(); close(); }}>
    <header><h2 id="runium-guide-title">Getting started with Runium</h2><button type="button" className="cp-btn" onClick={close}>Close</button></header>
    <p>Runium is a browser-based workspace for building and previewing web projects and supported Python programs.</p>
    <ol>
      <li>Create a project from a template, edit a file and select Run to preview it.</li>
      <li>Use Simple Dev for quick edits, Advanced Dev for workspace tools, or Vibe Code for AI pairing.</li>
      <li>Your projects live in this browser profile. Export a source ZIP or use Backup workspace in Project Options to keep a recoverable copy.</li>
      <li>Connect a model with your own provider key, or pair a local MCP companion with an external agent. Provider usage may incur charges.</li>
      <li>Browser runtimes support a defined set of packages and operations. Host terminals and arbitrary Node applications are unavailable.</li>
    </ol>
    <div className="cp-toolbar-group">
      <button type="button" className="cp-btn" onClick={() => { close(); connections(); }}>AI connections</button>
      <button type="button" className="cp-btn" onClick={() => { close(); window.dispatchEvent(new Event("runium-open-feedback")); }}>Send feedback</button>
    </div>
  </dialog>;
}
