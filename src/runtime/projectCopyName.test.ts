import { describe, expect, it } from "vitest";
import { nextProjectCopyName } from "./projectCopyName";

describe("project copy names", () => {
  it("uses the first available suffix without changing existing names", () => {
    expect(nextProjectCopyName("Site", ["Site"])).toBe("Site (Copy)");
    expect(nextProjectCopyName("Site", ["Site", "site (copy)", "Site (Copy 2)"])).toBe("Site (Copy 3)");
    expect(nextProjectCopyName("Site", ["Site (Copy)", "Site (Copy 3)"])).toBe("Site (Copy 2)");
  });
});
