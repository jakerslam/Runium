import { describe, expect, it } from "vitest";
import { homeGreeting } from "./homeGreeting";

describe("home greeting", () => {
  it("uses the first name and avoids placeholder names", () => {
    expect(homeGreeting("Jay Smith", new Date(2026, 5, 3))).toBe("Welcome back, Jay");
    expect(homeGreeting("Jay Smith", new Date(2026, 5, 4))).toBe("What are we building today, Jay?");
    expect(homeGreeting("Local developer", new Date(2026, 5, 3))).toBe("Welcome back");
  });
  it("uses the local calendar for holidays", () => {
    expect(homeGreeting("Jay", new Date(2026, 11, 25))).toBe("Merry Christmas, Jay");
    expect(homeGreeting("Jay", new Date(2027, 0, 1))).toBe("Happy New Year, Jay");
    expect(homeGreeting("Jay", new Date(2026, 10, 26), "en-US")).toBe("Happy Thanksgiving, Jay");
    expect(homeGreeting("Jay", new Date(2026, 10, 26), "en-GB")).not.toContain("Thanksgiving");
  });
});
