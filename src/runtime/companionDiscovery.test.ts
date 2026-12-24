import { expect, it } from "vitest";
import { parseCompanionDiscovery, newConnectionKey, validCompanionPort } from "./companionDiscovery";

it("validates discovery without treating it as authorization", () => {
  const value = { service: "runium-companion", protocolVersion: 2, version: "0.5.0", instanceId: "a".repeat(32), capabilities: ["external-agents"] };
  expect(parseCompanionDiscovery(value)).toEqual(value);
  expect(parseCompanionDiscovery({ ...value, instanceId: "bad" })).toBeNull();
  expect(parseCompanionDiscovery({ ...value, service: "other" })).toBeNull();
  expect(parseCompanionDiscovery({ ...value, capabilities: [null] })).toBeNull();
  expect(newConnectionKey()).toMatch(/^[a-f0-9]{64}$/);
  expect(validCompanionPort("43127")).toBe(true);
  expect(validCompanionPort("65536")).toBe(false);
});
