"use client";

import React from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";

export function PanelToolbar({ className = "", children, label }: { className?: string; children: React.ReactNode; label: string }) {
  return <div className={`cs-panel-toolbar ${className}`} role="toolbar" aria-label={label}>{children}</div>;
}

export function PanelIconButton({ label, children, onClick, disabled, pressed, className = "" }: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
}) {
  return <button type="button" className={`cs-panel-icon-button ${className}`} aria-label={label} title={label} onClick={onClick} disabled={disabled} aria-pressed={pressed}>{children}</button>;
}

export function PanelOverflowMenu({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const focusedOnOpen = React.useRef(false);
  const [open, setOpen] = React.useState(false);
  const [position, setPosition] = React.useState<{ top: number; left: number } | null>(null);

  React.useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    if (!trigger || !popover) return;
    const updatePosition = () => {
      const anchor = trigger.getBoundingClientRect();
      const panel = popover.getBoundingClientRect();
      const left = Math.max(8, Math.min(window.innerWidth - panel.width - 8, anchor.right - panel.width));
      const below = anchor.bottom + 4;
      const top = below + panel.height <= window.innerHeight - 8
        ? below
        : Math.max(8, anchor.top - panel.height - 4);
      setPosition(previous => previous?.top === top && previous.left === left ? previous : { top, left });
    };
    updatePosition();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updatePosition);
    if (trigger.parentElement) observer?.observe(trigger.parentElement);
    window.addEventListener("resize", updatePosition);
    document.addEventListener("scroll", updatePosition, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) {
      focusedOnOpen.current = false;
      return;
    }
    if (!position || focusedOnOpen.current) return;
    focusedOnOpen.current = true;
    popoverRef.current?.querySelector<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']")?.focus();
  }, [open, position]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!popoverRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false);
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node;
      if (!popoverRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key === "Tab") {
        const items = [...(popoverRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']") ?? [])];
        if ((event.shiftKey && document.activeElement === items[0]) || (!event.shiftKey && document.activeElement === items.at(-1))) {
          event.preventDefault();
          setOpen(false);
          const trigger = triggerRef.current;
          const focusable = [...document.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']")]
            .filter(element => element.getClientRects().length && !popoverRef.current?.contains(element));
          const index = trigger ? focusable.indexOf(trigger) : -1;
          (event.shiftKey ? trigger : focusable[index + 1] ?? trigger)?.focus();
          return;
        }
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const items = [...(popoverRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']") ?? [])];
      if (!items.length) return;
      event.preventDefault();
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = event.key === "ArrowDown" ? (current + 1) % items.length : (current <= 0 ? items.length - 1 : current - 1);
      items[next].focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return <>
    <div className={`cs-panel-overflow ${className}`}>
      <button ref={triggerRef} type="button" className="cs-panel-overflow-trigger" aria-label={label} title={label} aria-haspopup="true" aria-expanded={open} onClick={() => { setPosition(null); setOpen(value => !value); }}>
        <MoreHorizontal size={15} aria-hidden="true" />
      </button>
    </div>
    {open && createPortal(<div ref={popoverRef} className="cs-panel-overflow-content" role="group" aria-label={label} style={{ top: position?.top ?? -1000, left: position?.left ?? -1000, visibility: position ? "visible" : "hidden" }} onClick={event => { if ((event.target as HTMLElement).closest("button")) setOpen(false); }}>
      {children}
    </div>, document.body)}
  </>;
}

export function PanelStatusStrip({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <footer className={`cs-panel-status ${className}`}>{children}</footer>;
}
