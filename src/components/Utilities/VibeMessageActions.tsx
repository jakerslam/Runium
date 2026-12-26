import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export function VibeMessageActions({ content }: { content: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try { await navigator.clipboard.writeText(content); setState("copied"); }
    catch { setState("failed"); }
  };
  return <div className="rn-vibe-message-actions">
    <button type="button" onClick={() => void copy()} aria-label="Copy message">
      {state === "copied" ? <Check size={13}/> : <Copy size={13}/>}
      {state === "copied" ? "Copied" : "Copy"}
    </button>
    {state === "failed" && <small role="status">Clipboard access was unavailable.</small>}
  </div>;
}
