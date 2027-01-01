import { describe, expect, it } from "vitest";
import { formatVisualDistance, measureVisualDistance } from "./measurements";

describe("visual distance guides", () => {
  it("measures horizontal border-box gaps at the shared vertical midpoint", () => {
    const a = { x: 10, y: 20, width: 40, height: 30 };
    const b = { x: 75, y: 30, width: 20, height: 40 };
    expect(measureVisualDistance(a, b)).toEqual([{ axis: "x", x: 50, y: 40, length: 25 }]);
    expect(measureVisualDistance(b, a)).toEqual(measureVisualDistance(a, b));
  });
  it("measures vertical and diagonal gaps without rounding geometry", () => {
    expect(measureVisualDistance({ x: 0, y: 0, width: 20, height: 10 }, { x: 5, y: 22.5, width: 10, height: 5 }))
      .toEqual([{ axis: "y", x: 10, y: 10, length: 12.5 }]);
    expect(measureVisualDistance({ x: 0, y: 0, width: 10, height: 10 }, { x: 30, y: 40, width: 10, height: 10 }))
      .toEqual([{ axis: "x", x: 10, y: 5, length: 20 }, { axis: "y", x: 35, y: 10, length: 30 }]);
    expect(formatVisualDistance(12.345)).toBe("12.35 px");
  });
  it("does not invent gaps for overlapping, contained or touching boxes", () => {
    const a = { x: 0, y: 0, width: 20, height: 20 };
    for (const b of [{ x: 5, y: 5, width: 5, height: 5 }, { x: 20, y: 0, width: 10, height: 10 }])
      expect(measureVisualDistance(a, b)).toEqual([]);
  });
});
