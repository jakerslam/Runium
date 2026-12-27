"use client";

import type { ReactNode, Ref } from "react";
import { X } from "lucide-react";
import "./runiumDialog.css";

export function PopupHeader({ title, titleId, icon, onClose, closeLabel = "Close dialog", closeButtonRef }: {
  title: string;
  titleId?: string;
  icon?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
  closeButtonRef?: Ref<HTMLButtonElement>;
}) {
  return <header className="runium-popup-header">
    {icon}
    <h2 id={titleId}>{title}</h2>
    <button ref={closeButtonRef} type="button" className="runium-popup-close" aria-label={closeLabel} title={closeLabel} onClick={onClose}><X size={15} aria-hidden="true" /></button>
  </header>;
}
