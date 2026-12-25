import "./runiumSpinner.css";

interface RuniumSpinnerProps {
  label?: string;
  size?: "sm" | "md";
  fullHeight?: boolean;
}

export function RuniumSpinner({ label, size = "md", fullHeight = false }: RuniumSpinnerProps) {
  return (
    <div
      className={`runium-spinner-wrap${fullHeight ? " is-full" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label ?? "Loading"}
    >
      <span className={`runium-spinner is-${size}`} aria-hidden="true" />
      {label && <span className="runium-spinner-label">{label}</span>}
    </div>
  );
}
