"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { SIMPLE_DEV_PRESETS, type SimpleDevPreset } from "../../runtime/simpleDevLayout";

function LayoutThumb({ preset }: { preset: SimpleDevPreset }) {
  const box = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, rx: 1.5 };
  return (
    <svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true">
      {preset === "classic" && (
        <>
          <rect x="2" y="2" width="17" height="19" {...box} />
          <rect x="21.5" y="2" width="17" height="19" {...box} />
          <rect x="41" y="2" width="17" height="19" {...box} />
          <rect x="2" y="24" width="56" height="14" {...box} />
        </>
      )}
      {preset === "split" && (
        <>
          <rect x="2" y="2" width="26.5" height="36" {...box} />
          <rect x="31.5" y="2" width="26.5" height="36" {...box} />
        </>
      )}
      {preset === "stacked" && (
        <>
          <rect x="2" y="2" width="24" height="10.5" {...box} />
          <rect x="2" y="14.75" width="24" height="10.5" {...box} />
          <rect x="2" y="27.5" width="24" height="10.5" {...box} />
          <rect x="29" y="2" width="29" height="36" {...box} />
        </>
      )}
      {preset === "quad" && (
        <>
          <rect x="2" y="2" width="26.5" height="16.5" {...box} />
          <rect x="31.5" y="2" width="26.5" height="16.5" {...box} />
          <rect x="2" y="21.5" width="26.5" height="16.5" {...box} />
          <rect x="31.5" y="21.5" width="26.5" height="16.5" {...box} />
        </>
      )}
      {preset === "focused" && <rect x="2" y="2" width="56" height="36" {...box} />}
      {preset === "custom" && (
        <>
          <rect x="2" y="2" width="34" height="20" {...box} />
          <rect x="39" y="2" width="19" height="20" {...box} />
          <rect x="2" y="25" width="56" height="13" {...box} />
        </>
      )}
    </svg>
  );
}

export function SimpleDevLayoutPicker({
  value,
  onChange,
}: {
  value: SimpleDevPreset;
  onChange: (preset: SimpleDevPreset) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentLabel = SIMPLE_DEV_PRESETS.find(([id]) => id === value)?.[1] ?? "Layout";

  return (
    <div ref={rootRef} className="cs-layout-picker" style={{ position: "relative", display: "inline-flex" }}>
      <button
        type="button"
        aria-label={`Workspace layout: ${currentLabel}`}
        title={`Layout: ${currentLabel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        style={{ display: "inline-flex", alignItems: "center", gap: 3, height: 26, padding: "0 6px" }}
      >
        <LayoutGrid size={14} aria-hidden="true" />
        <ChevronDown size={11} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Workspace layout presets"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 40,
            display: "grid",
            gridTemplateColumns: "repeat(3, 88px)",
            gap: 6,
            padding: 8,
            borderRadius: 8,
            border: "1px solid var(--rn-border, #292929)",
            background: "var(--rn-surface, #1e1e1e)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
          }}
        >
          {SIMPLE_DEV_PRESETS.map(([id, label]) => {
            const active = id === value;
            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange(id);
                  setOpen(false);
                }}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                  padding: "6px 4px",
                  borderRadius: 6,
                  border: active ? "1px solid var(--rn-accent, #a78bfa)" : "1px solid var(--rn-border, #292929)",
                  background: active ? "var(--rn-hover, rgba(167,139,250,0.12))" : "transparent",
                  color: "var(--rn-text, #e5e5e5)",
                  fontSize: 11,
                  cursor: "pointer",
                }}
              >
                <LayoutThumb preset={id} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
