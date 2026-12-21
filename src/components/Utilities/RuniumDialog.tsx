"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, X } from "lucide-react";
import "./runiumDialog.css";

type DialogKind = "prompt" | "confirm" | "alert";
interface DialogRequest {
  id: number;
  kind: DialogKind;
  title: string;
  message: string;
  defaultValue: string;
  confirmLabel: string;
  resolve: (value: string | boolean | null | void) => void;
}

let current: DialogRequest | null = null;
const queue: DialogRequest[] = [];
const listeners = new Set<() => void>();
let nextId = 1;

function notify() { listeners.forEach((listener) => listener()); }
function advance() { current = queue.shift() ?? null; notify(); }
function enqueue(kind: DialogKind, message: string, defaultValue = "", confirmLabel = "Continue"): Promise<string | boolean | null | void> {
  return new Promise<string | boolean | null | void>((resolve) => {
    const request: DialogRequest = { id: nextId++, kind, title: kind === "alert" ? "Runium" : kind === "confirm" ? "Confirm action" : "Enter a value", message, defaultValue, confirmLabel, resolve };
    if (current) queue.push(request);
    else current = request;
    notify();
  });
}

export function studioPrompt(message: string, defaultValue = "") { return enqueue("prompt", message, defaultValue) as Promise<string | null>; }
export function studioConfirm(message: string, confirmLabel = "Continue") { return enqueue("confirm", message, "", confirmLabel) as Promise<boolean>; }
export function studioAlert(message: string) { return enqueue("alert", message) as Promise<void>; }

function subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
function getSnapshot() { return current; }

export function RuniumDialogHost() {
  const dialog = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (dialog && !previousFocusRef.current) previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog?.kind === "prompt") {
      setDraft(dialog.defaultValue);
      requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.select(); });
    } else if (dialog) requestAnimationFrame(() => primaryRef.current?.focus());
    if (!dialog && previousFocusRef.current) {
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      requestAnimationFrame(() => previous.focus());
    }
  }, [dialog]);

  if (!dialog || typeof document === "undefined") return null;
  const finish = (value: string | boolean | null | void) => { dialog.resolve(value); advance(); };
  const cancel = () => finish(dialog.kind === "confirm" ? false : dialog.kind === "prompt" ? null : undefined);

  return createPortal(<div className="runium-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) cancel(); }}>
    <section className="runium-dialog" role="dialog" aria-modal="true" aria-labelledby={`runium-dialog-title-${dialog.id}`} aria-describedby={`runium-dialog-message-${dialog.id}`} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); cancel(); return; }
      if (event.key === "Tab") {
        const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)"));
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
      <header className="runium-dialog-header"><span className="runium-dialog-icon"><AlertTriangle size={16} aria-hidden="true" /></span><h2 id={`runium-dialog-title-${dialog.id}`}>{dialog.title}</h2><button type="button" className="runium-dialog-close" aria-label="Close dialog" onClick={cancel}><X size={15} /></button></header>
      <p id={`runium-dialog-message-${dialog.id}`}>{dialog.message}</p>
      {dialog.kind === "prompt" && <input ref={inputRef} type="text" aria-label="Value" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); finish(draft); } }} />}
      <footer>
        {dialog.kind !== "alert" && <button type="button" className="runium-dialog-secondary" onClick={cancel}>Cancel</button>}
        <button ref={primaryRef} type="button" className="runium-dialog-primary" onClick={() => finish(dialog.kind === "prompt" ? draft : dialog.kind === "confirm" ? true : undefined)}><Check size={14} />{dialog.kind === "prompt" ? "Save" : dialog.kind === "alert" ? "OK" : dialog.confirmLabel}</button>
      </footer>
    </section>
  </div>, document.body);
}
