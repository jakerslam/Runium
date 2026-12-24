import { describe, expect, it } from "vitest";
import { connectionFailure, VibeProviderError } from "./vibeApiClient";

describe("Vibe connection failures", () => {
  it("recognizes rejected credentials and interrupted connections", () => {
    expect(connectionFailure(new VibeProviderError("Rejected", 401))).toBe("auth");
    expect(connectionFailure(new Error("The provider rejected this key"))).toBe("auth");
    expect(connectionFailure(new TypeError("Failed to fetch"))).toBe("unavailable");
    expect(connectionFailure(new Error("Local AI bridge unavailable"))).toBe("unavailable");
  });
  it("leaves unrelated request errors available for retry", () => {
    expect(connectionFailure(new Error("The request exceeds the context limit"))).toBeNull();
  });
});
