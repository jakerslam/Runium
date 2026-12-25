import { Bot, User } from "lucide-react";
import type { ActorKind } from "../../runtime/coordination/model";

export function ActorBadge({ kind, name }: { kind?: ActorKind; name?: string }) {
  if (!name) return <span className="dc-muted">Unassigned</span>;
  const Icon = kind === "human" ? User : Bot;
  return (
    <span className={`dc-actor dc-actor-${kind ?? "agent"}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{name}</span>
    </span>
  );
}