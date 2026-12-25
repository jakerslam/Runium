import { Bot, User } from "lucide-react";
import type { ActorKind, IdentityVerification } from "../../runtime/coordination/model";

const VERIFICATION_LABEL: Record<IdentityVerification, string> = {
  verified_provider: "Verified provider identity",
  local_session: "Local session claim",
  self_reported: "Self-reported — not independently verified",
};

export function ActorBadge({
  kind,
  name,
  verification,
}: {
  kind?: ActorKind;
  name?: string;
  verification?: IdentityVerification;
}) {
  if (!name) return <span className="dc-muted">Unassigned</span>;
  const Icon = kind === "human" ? User : Bot;
  const title = verification ? VERIFICATION_LABEL[verification] : undefined;
  return (
    <span className={`dc-actor dc-actor-${kind ?? "agent"}`} title={title}>
      <Icon size={12} aria-hidden="true" />
      <span>{name}</span>
      {verification === "self_reported" && <span className="dc-actor-unverified" aria-label="Unverified">?</span>}
    </span>
  );
}