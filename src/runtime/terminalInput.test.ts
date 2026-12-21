import { describe, expect, it } from "vitest";
import { nextTerminalCursor, previousTerminalCursor, removeTerminalGraphemeBefore, terminalCellsAfterCursor, terminalCellsBetween } from "./terminalInput";

describe("terminal grapheme editing", () => {
  it("moves and deletes by complete Unicode graphemes", () => {
    const value = "a👩‍💻e\u0301界";
    const cursorAfterEmoji = "a👩‍💻".length;
    expect(previousTerminalCursor(value, cursorAfterEmoji)).toBe(1);
    expect(nextTerminalCursor(value, 1)).toBe(cursorAfterEmoji);
    expect(removeTerminalGraphemeBefore(value, cursorAfterEmoji)).toEqual({ value: "ae\u0301界", cursor: 1 });
  });

  it("uses terminal cell widths for cursor restoration", () => {
    expect(terminalCellsBetween("A界👋e\u0301", 1, "A界👋e\u0301".length)).toBe(5);
    expect(terminalCellsAfterCursor("界tail", 0)).toBe(6);
    expect(terminalCellsAfterCursor("界tail", 1)).toBe(4);
  });
});
