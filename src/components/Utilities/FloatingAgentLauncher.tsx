import "./floatingAgent.css";
import { Sparkles } from "lucide-react";
import type { RefObject } from "react";

export function FloatingAgentLauncher({ buttonRef, state, onOpen }: {
  buttonRef: RefObject<HTMLButtonElement | null>; state: string; onOpen: () => void;
}) {
  return <button ref={buttonRef} type="button" className="rn-floating-launcher"
    aria-label={"Open Runium agent" + (state !== "idle" ? " · " + state : "")} title="Open Runium agent" onClick={onOpen}>
    <Sparkles size={19} aria-hidden="true"/>
    {state !== "idle" && <span className="rn-floating-state" data-state={state} aria-hidden="true"/>}
  </button>;
}
