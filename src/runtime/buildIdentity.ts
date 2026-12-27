import version from "../version.generated.json";

export function buildIdentityText() {
  return [
    "Runium " + version.version,
    "Commit " + version.commit + (version.dirty ? " (local changes)" : ""),
    "Environment " + version.environment,
    "Built " + version.builtAt,
  ].join("\n");
}

export const buildIdentity = version;
