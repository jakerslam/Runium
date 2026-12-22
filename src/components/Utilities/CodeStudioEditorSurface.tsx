"use client";

import React from "react";
import "./codeStudioEditorSurface.css";

export function CodeStudioEditorSurface({ children }: { children: React.ReactNode }) {
  return <div className="cp-editor-body cs-editor-body"><div className="cp-editor-surface cs-editor-surface">{children}</div></div>;
}
