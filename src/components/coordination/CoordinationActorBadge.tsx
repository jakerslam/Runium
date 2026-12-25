import { Bot, User } from "lucide-react";
import type { ActorReference } from "../../runtime/coordination/model";
import { formatAssigneeLabel } from "../../runtime/coordination/taskPresentation";

const VERIFICATION_LABEL: Record<ActorReference["verification"], string> = {
  verified_provider: "Verified provider identity",
  local_session: "Local session claim",
  self_reported: "Self-reported — not independently verified",
};

export function ActorBadge({ assignee }: { assignee?: ActorReference }) {
  if (!assignee?.displayName) return <span className="dc-muted">Unassigned</span>;
  const Icon = assignee.kind === "human" ? User : Bot;
  const title = VERIFICATION_LABEL[assignee.verification];
  const label = formatAssigneeLabel(assignee) ?? assignee.displayName;
  return (
    <span className={`dc-actor dc-actor-${assignee.kind}`} title={title}>
      <Icon size={12} aria-hidden="true" />
      <span>{label}</span>
      {assignee.verification === "self_reported" && (
        <span className="dc-actor-unverified" aria-label="Unverified">?</span>
      )}
    </span>
  );
}