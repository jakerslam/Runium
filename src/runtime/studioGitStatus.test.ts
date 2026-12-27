import { describe, expect, it } from "vitest";
import { studioGitChangeState } from "./studioGitStatus";

describe("Git status presentation", () => {
  it("distinguishes clean, staged, unstaged and mixed changes", () => {
    expect(studioGitChangeState(1, 1, 1).label).toBe("Clean");
    expect(studioGitChangeState(1, 2, 1).label).toBe("Unstaged");
    expect(studioGitChangeState(1, 2, 2).label).toBe("Staged");
    expect(studioGitChangeState(1, 2, 3).label).toBe("Staged and unstaged");
    expect(studioGitChangeState(0, 2, 0).label).toBe("Unstaged");
    expect(studioGitChangeState(1, 0, 1).label).toBe("Unstaged");
  });
});
