export type MeasurementRect = { x: number; y: number; width: number; height: number };
export type DistanceGuide = { axis: "x" | "y"; x: number; y: number; length: number };

/** Measure the space between border boxes in document CSS pixels. */
export function measureVisualDistance(a: MeasurementRect, b: MeasurementRect): DistanceGuide[] {
  const ar = a.x + a.width, ab = a.y + a.height;
  const br = b.x + b.width, bb = b.y + b.height;
  const x1 = Math.min(ar, br), x2 = Math.max(a.x, b.x);
  const y1 = Math.min(ab, bb), y2 = Math.max(a.y, b.y);
  const xGap = x2 - x1, yGap = y2 - y1;
  const guides: DistanceGuide[] = [];
  if (xGap > 0) {
    const left = a.x < b.x ? a : b;
    const y = yGap > 0 ? left.y + left.height / 2 : (Math.max(a.y, b.y) + Math.min(ab, bb)) / 2;
    guides.push({ axis: "x", x: x1, y, length: xGap });
  }
  if (yGap > 0) {
    const right = a.x > b.x ? a : b;
    const x = xGap > 0 ? right.x + right.width / 2 : (Math.max(a.x, b.x) + Math.min(ar, br)) / 2;
    guides.push({ axis: "y", x, y: y1, length: yGap });
  }
  return guides;
}

export function formatVisualDistance(value: number) {
  return Number(value.toFixed(2)).toString() + " px";
}
