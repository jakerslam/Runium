import { describe, expect, it } from "vitest";
import { snapVisualMovement } from "./snapping";
import { visualBridgeScript } from "./bridge";

const rect = { left: 10, top: 20, width: 20, height: 10 };
describe("visual movement snapping", () => {
  it("snaps independently to nearby peer edges and centers", () => {
    expect(snapVisualMovement(rect, [{ left: 50, top: 60, width: 40, height: 20 }], 19, 39, false))
      .toEqual({ dx: 20, dy: 40, guides: [{ axis: "x", at: 50 }, { axis: "y", at: 60 }] });
  });
  it("allows precision movement with Alt and ignores hidden peers", () => {
    const peers = [{ left: 50, top: 60, width: 40, height: 20 }, { left: 30, top: 30, width: 0, height: 20 }];
    expect(snapVisualMovement(rect, peers, 19, 39, true)).toEqual({ dx: 19, dy: 39, guides: [] });
    expect(snapVisualMovement(rect, [peers[1]!], 1, 1, false)).toEqual({ dx: 1, dy: 1, guides: [] });
  });
  it("does not snap beyond the threshold and chooses the closest match", () => {
    expect(snapVisualMovement(rect, [{ left: 100, top: 100, width: 20, height: 20 }], 0, 0, false).guides).toEqual([]);
    const result = snapVisualMovement(rect, [{ left: 50, top: 60, width: 40, height: 20 }, { left: 49, top: 59, width: 20, height: 10 }], 19, 39, false);
    expect(result).toEqual({ dx: 19, dy: 39, guides: [{ axis: "x", at: 49 }, { axis: "y", at: 59 }] });
  });
  it("embeds a standalone executable snap function in the sandbox script", () => {
    const script = visualBridgeScript("test", "build").replace(/^<script>|<\/script>$/g, "");
    expect(() => new Function(script)).not.toThrow();
    const embedded = /const snapMovement = ([\s\S]*?);\n    const snapped=/.exec(script)?.[1];
    expect(embedded).toBeTruthy();
    const fn = new Function("return (" + embedded + ")")() as typeof snapVisualMovement;
    expect(fn(rect, [{ left: 50, top: 60, width: 40, height: 20 }], 19, 39, false))
      .toEqual(snapVisualMovement(rect, [{ left: 50, top: 60, width: 40, height: 20 }], 19, 39, false));
  });
});
