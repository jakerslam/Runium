"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, X } from "lucide-react";
import "./runiumDialog.css";

type DialogKind = "prompt" | "confirm" | "alert" | "choice";
export type StudioChoice = { value: string; label: string; description?: string; destructive?: boolean };
export type StudioChoiceResult = { value: string; applyToRemaining: boolean };
interface DialogRequest {
  id: number;
  kind: DialogKind;
  title: string;
  message: string;
  defaultValue: string;
  confirmLabel: string;
  choices?: StudioChoice[];
  applyLabel?: string;
  resolve: (value: string | boolean | StudioChoiceResult | null | void) => void;
}

let current: DialogRequest | null = null;
const queue: DialogRequest[] = [];
const listeners = new Set<() => void>();
let nextId = 1;

function notify() { listeners.forEach((listener) => listener()); }
function advance() { current = queue.shift() ?? null; notify(); }
function enqueue(kind: DialogKind, message: string, defaultValue = "", confirmLabel = "Continue", choices?: StudioChoice[], applyLabel?: string, titleOverride?: string): Promise<string | boolean | StudioChoiceResult | null | void> {
  return new Promise<string | boolean | StudioChoiceResult | null | void>((resolve) => {
    const request: DialogRequest = { id: nextId++, kind, title: titleOverride ?? (kind === "alert" ? "Runium" : kind === "confirm" ? "Confirm action" : kind === "choice" ? "Resolve import conflict" : "Enter a value"), message, defaultValue, confirmLabel, choices, applyLabel, resolve };
    if (current) queue.push(request);
    else current = request;
    notify();
  });
}

export function studioPrompt(message: string, defaultValue = "", title?: string) { return enqueue("prompt", message, defaultValue, "Continue", undefined, undefined, title) as Promise<string | null>; }
export function studioConfirm(message: string, confirmLabel = "Continue") { return enqueue("confirm", message, "", confirmLabel) as Promise<boolean>; }
export function studioAlert(message: string) { return enqueue("alert", message) as Promise<void>; }
export function studioChoose(message: string, choices: StudioChoice[], applyLabel?: string, titleOverride?: string) { return enqueue("choice", message, "", "Continue", choices, applyLabel, titleOverride) as Promise<StudioChoiceResult | null>; }

function subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
function getSnapshot() { return current; }

export function RuniumDialogHost() {
  const dialog = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const [draft, setDraft] = useState("");
  const [applyToRemaining, setApplyToRemaining] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (dialog && !previousFocusRef.current) previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog?.kind === "prompt") {
      setDraft(dialog.defaultValue);
      requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.select(); });
    } else if (dialog?.kind === "choice") {
      setApplyToRemaining(false);
      requestAnimationFrame(() => primaryRef.current?.focus());
    } else if (dialog) requestAnimationFrame(() => primaryRef.current?.focus());
    if (!dialog && previousFocusRef.current) {
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      requestAnimationFrame(() => previous.focus());
    }
  }, [dialog]);

  if (!dialog || typeof document === "undefined") return null;
  const finish = (value: string | boolean | StudioChoiceResult | null | void) => { dialog.resolve(value); advance(); };
  const cancel = () => finish(dialog.kind === "confirm" ? false : dialog.kind === "prompt" || dialog.kind === "choice" ? null : undefined);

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
      {dialog.kind === "prompt" && <input ref={inputRef} type="text" aria-label={dialog.title === "Rename project" ? "Project name" : "Value"} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); finish(draft); } }} />}
      {dialog.kind === "choice" && <div className="runium-dialog-choices">{dialog.choices?.map((choice, index) => <button key={choice.value} ref={index === 2 ? primaryRef : undefined} type="button" className={choice.destructive ? "runium-dialog-choice is-destructive" : "runium-dialog-choice"} onClick={() => finish({ value: choice.value, applyToRemaining })}><span>{choice.label}</span>{choice.description && <small>{choice.description}</small>}</button>)}{dialog.applyLabel && <label className="runium-dialog-apply"><input type="checkbox" checked={applyToRemaining} onChange={event => setApplyToRemaining(event.target.checked)} />{dialog.applyLabel}</label>}</div>}
      <footer>
        {dialog.kind !== "alert" && <button type="button" className="runium-dialog-secondary" onClick={cancel}>Cancel</button>}
        {dialog.kind !== "choice" && <button ref={primaryRef} type="button" className="runium-dialog-primary" onClick={() => finish(dialog.kind === "prompt" ? draft : dialog.kind === "confirm" ? true : undefined)}><Check size={14} />{dialog.kind === "prompt" ? "Save" : dialog.kind === "alert" ? "OK" : dialog.confirmLabel}</button>}
      </footer>
    </section>
  </div>, document.body);
}
