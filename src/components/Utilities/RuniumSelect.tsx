"use client";

import React, { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import "./runiumSelect.css";

type OptionElement = React.ReactElement<{ value?: string | number; disabled?: boolean; children?: React.ReactNode }>;
export type RuniumSelectChangeEvent = { target: { value: string }; currentTarget: { value: string } };

interface RuniumSelectProps {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: RuniumSelectChangeEvent) => void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  title?: string;
  "aria-label"?: string;
}

function optionLabel(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(optionLabel).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node)) return optionLabel(node.props.children);
  return "";
}

function lastEnabledIndex(options: Array<{ disabled: boolean }>) {
  for (let index = options.length - 1; index >= 0; index--) if (!options[index]?.disabled) return index;
  return -1;
}

export function RuniumSelect({ value, defaultValue, onChange, children, className = "", disabled = false, id, title, "aria-label": ariaLabel }: RuniumSelectProps) {
  const generatedId = useId().replace(/:/g, "");
  const triggerId = id ?? `runium-select-${generatedId}`;
  const listboxId = `${triggerId}-options`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const typeaheadRef = useRef({ text: "", at: 0 });
  const controlled = value !== undefined;
  const options = useMemo(() => Children.toArray(children).flatMap((child) => {
    if (!isValidElement(child) || child.type !== "option") return [];
    const option = child as OptionElement;
    const optionValue = option.props.value === undefined ? optionLabel(option.props.children) : String(option.props.value);
    return [{ value: optionValue, label: optionLabel(option.props.children), disabled: Boolean(option.props.disabled) }];
  }), [children]);
  const initialValue = String(defaultValue ?? options[0]?.value ?? "");
  const [internalValue, setInternalValue] = useState(initialValue);
  const selectedValue = controlled ? String(value) : internalValue;
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === selectedValue));
  const selected = options.find((option) => option.value === selectedValue) ?? options[0];
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({ visibility: "hidden" });

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const estimatedHeight = Math.min(320, options.length * 36 + 8);
      const spaceBelow = Math.max(48, window.innerHeight - rect.bottom - 12);
      const spaceAbove = Math.max(48, rect.top - 12);
      const opensUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
      const availableHeight = opensUp ? spaceAbove : spaceBelow;
      const width = Math.min(rect.width, Math.max(96, window.innerWidth - 16));
      setMenuStyle({
        position: "fixed",
        left: `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`,
        top: opensUp ? "auto" : `${rect.bottom + 4}px`,
        bottom: opensUp ? `${window.innerHeight - rect.top + 4}px` : "auto",
        width: `${width}px`,
        minWidth: `${Math.min(188, width)}px`,
        maxHeight: `${Math.min(320, availableHeight)}px`,
        visibility: "visible",
      });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !listboxRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    if (open) listboxRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const choose = (option: typeof options[number]) => {
    if (option.disabled) return;
    if (option.value !== selectedValue) {
      if (!controlled) setInternalValue(option.value);
      onChange?.({ target: { value: option.value }, currentTarget: { value: option.value } });
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveActive = (direction: 1 | -1) => {
    if (!options.length) return;
    setActiveIndex((current) => {
      let next = current;
      for (let count = 0; count < options.length; count++) {
        next = (next + direction + options.length) % options.length;
        if (!options[next]?.disabled) return next;
      }
      return current;
    });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        const firstEnabled = options.findIndex((option) => !option.disabled);
        const lastEnabled = lastEnabledIndex(options);
        setActiveIndex(event.key === "ArrowDown" ? Math.max(0, firstEnabled) : Math.max(0, lastEnabled));
        setOpen(true);
      } else moveActive(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      if (!open) return;
      event.preventDefault();
      const index = event.key === "Home" ? options.findIndex((option) => !option.disabled) : lastEnabledIndex(options);
      if (index >= 0) setActiveIndex(index);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) { const option = options[activeIndex]; if (option) choose(option); }
      else { setActiveIndex(selectedIndex); setOpen(true); }
      return;
    }
    if (event.key === "Escape" && open) { event.preventDefault(); setOpen(false); return; }
    if (event.key === "Tab" && open) { setOpen(false); return; }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      typeaheadRef.current.text = now - typeaheadRef.current.at > 800 ? event.key : typeaheadRef.current.text + event.key;
      typeaheadRef.current.at = now;
      const query = typeaheadRef.current.text.toLocaleLowerCase();
      const start = open ? activeIndex + 1 : selectedIndex + 1;
      const ordered = [...options.slice(start), ...options.slice(0, start)];
      const found = ordered.find((option) => !option.disabled && option.label.toLocaleLowerCase().startsWith(query));
      const index = found ? options.indexOf(found) : -1;
      if (index >= 0) { setActiveIndex(index); setOpen(true); }
    }
  };

  const popup = open && typeof document !== "undefined" ? createPortal(<div id={listboxId} ref={listboxRef} role="listbox" aria-label={ariaLabel} aria-labelledby={ariaLabel ? undefined : triggerId} className="runium-select-listbox" style={menuStyle}>
    {options.map((option, index) => <div
      key={`${option.value}-${index}`}
      id={`${listboxId}-option-${index}`}
      data-index={index}
      role="option"
      data-value={option.value}
      aria-selected={option.value === selectedValue}
      aria-disabled={option.disabled || undefined}
      className={`runium-select-option${index === activeIndex ? " is-active" : ""}${option.value === selectedValue ? " is-selected" : ""}`}
      onMouseEnter={() => setActiveIndex(index)}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => choose(option)}
    >{option.label}</div>)}
  </div>, triggerRef.current?.closest("dialog[open]") ?? document.body) : null;

  return <>
    <span className="runium-select" data-runium-select>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        data-value={selectedValue}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open ? `${listboxId}-option-${activeIndex}` : undefined}
        disabled={disabled}
        title={title}
        className={`runium-select-trigger ${className}`.trim()}
        onClick={() => { if (!disabled) { setActiveIndex(selectedIndex); setOpen((current) => !current); } }}
        onKeyDown={onKeyDown}
      >
        <span className="runium-select-value">{selected?.label ?? ""}</span>
        <ChevronDown size={13} aria-hidden="true" className={open ? "is-open" : ""} />
      </button>
    </span>
    {popup}
  </>;
}
