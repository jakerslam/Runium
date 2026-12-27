import React, { createContext, useContext } from "react";
import { createPortal } from "react-dom";

export const WorkbenchInlineHeaderContext = createContext<HTMLElement | null>(null);

export function WorkbenchInlineHeader({ children }: { children: React.ReactNode }) {
  const header = useContext(WorkbenchInlineHeaderContext);
  if (!header) return <>{children}</>;
  return createPortal(<div className="ly-workbench-inline-header">{children}</div>, header);
}
