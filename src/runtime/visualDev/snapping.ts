export type SnapRect = { left: number; top: number; width: number; height: number };
export type SnapGuide = { axis: "x" | "y"; at: number };

/** Snap a translated rectangle to the nearest edge or center of a snapshot of its peers.
 * This function is also embedded in the isolated preview bridge. Keep it self-contained.
 */
export function snapVisualMovement(rect: SnapRect, peers: SnapRect[], dx: number, dy: number, disabled: boolean): { dx: number; dy: number; guides: SnapGuide[] } {
  const guides: SnapGuide[] = [];
  if (disabled) return { dx, dy, guides };
  let bestX = 5, bestY = 5;
  let x: { delta: number; at: number } | null = null;
  let y: { delta: number; at: number } | null = null;
  for (const peer of peers) {
    if (!(peer.width > 0 && peer.height > 0)) continue;
    for (const a of [rect.left, rect.left + rect.width / 2, rect.left + rect.width]) {
      for (const b of [peer.left, peer.left + peer.width / 2, peer.left + peer.width]) {
        const delta = b - (a + dx);
        if (Math.abs(delta) < bestX) { bestX = Math.abs(delta); x = { delta, at: b }; }
      }
    }
    for (const a of [rect.top, rect.top + rect.height / 2, rect.top + rect.height]) {
      for (const b of [peer.top, peer.top + peer.height / 2, peer.top + peer.height]) {
        const delta = b - (a + dy);
        if (Math.abs(delta) < bestY) { bestY = Math.abs(delta); y = { delta, at: b }; }
      }
    }
  }
  if (x) { dx += x.delta; guides.push({ axis: "x", at: x.at }); }
  if (y) { dy += y.delta; guides.push({ axis: "y", at: y.at }); }
  return { dx, dy, guides };
}
