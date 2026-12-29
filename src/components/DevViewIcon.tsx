import "./devViewIcon.css";
import { CodeXml, MessagesSquare, PenTool, SquareTerminal } from "lucide-react";

const viewIcons = {
  simple: CodeXml,
  advanced: SquareTerminal,
  vibe: MessagesSquare,
  visual: PenTool,
} as const;

export function DevViewIcon({ view, size = 16 }: { view: keyof typeof viewIcons; size?: number }) {
  const Icon = viewIcons[view];
  return <Icon size={size} data-view-icon={view} aria-hidden="true" />;
}
