export type CompanionDiscovery = {
  service: "runium-companion";
  protocolVersion: number;
  version: string;
  instanceId: string;
  capabilities: string[];
};

export function parseCompanionDiscovery(value: unknown): CompanionDiscovery | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<CompanionDiscovery>;
  if (v.service !== "runium-companion" || !Number.isInteger(v.protocolVersion) ||
      typeof v.version !== "string" || !/^[a-f0-9]{32}$/.test(v.instanceId ?? "") ||
      !Array.isArray(v.capabilities) || !v.capabilities.every(c => typeof c === "string")) return null;
  return v as CompanionDiscovery;
}

export function newConnectionKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, "0")).join("");
}

export function validCompanionPort(port: string): boolean {
  return /^\d{4,5}$/.test(port) && +port >= 1024 && +port <= 65535;
}
