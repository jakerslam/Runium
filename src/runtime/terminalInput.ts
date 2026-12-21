interface GraphemeRange {
  segment: string;
  start: number;
  end: number;
}

function graphemeRanges(value: string): GraphemeRange[] {
  if (typeof Intl.Segmenter === "function") {
    return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value)]
      .map(({ segment, index }) => ({ segment, start: index, end: index + segment.length }));
  }
  let offset = 0;
  return Array.from(value, (segment) => {
    const start = offset;
    offset += segment.length;
    return { segment, start, end: offset };
  });
}

function isWideCodePoint(codePoint: number): boolean {
  return codePoint >= 0x1100 && (
    codePoint <= 0x115f || codePoint === 0x2329 || codePoint === 0x232a ||
    (codePoint >= 0x2e80 && codePoint <= 0xa4cf && codePoint !== 0x303f) ||
    (codePoint >= 0xac00 && codePoint <= 0xd7a3) ||
    (codePoint >= 0xf900 && codePoint <= 0xfaff) ||
    (codePoint >= 0xfe10 && codePoint <= 0xfe19) ||
    (codePoint >= 0xfe30 && codePoint <= 0xfe6f) ||
    (codePoint >= 0xff00 && codePoint <= 0xff60) ||
    (codePoint >= 0xffe0 && codePoint <= 0xffe6) ||
    (codePoint >= 0x1f000 && codePoint <= 0x1faff) ||
    (codePoint >= 0x20000 && codePoint <= 0x3fffd)
  );
}

function graphemeCellWidth(segment: string): number {
  const codePoints = Array.from(segment, (character) => character.codePointAt(0) ?? 0);
  return codePoints.some(isWideCodePoint) ? 2 : 1;
}

export function previousTerminalCursor(value: string, cursor: number): number {
  return graphemeRanges(value).find((range) => range.end === cursor)?.start ?? cursor;
}

export function nextTerminalCursor(value: string, cursor: number): number {
  return graphemeRanges(value).find((range) => range.start === cursor)?.end ?? cursor;
}

export function removeTerminalGraphemeBefore(value: string, cursor: number): { value: string; cursor: number } {
  const start = previousTerminalCursor(value, cursor);
  return start === cursor
    ? { value, cursor }
    : { value: value.slice(0, start) + value.slice(cursor), cursor: start };
}

/** Count terminal cells after a UTF-16 cursor offset, accounting for wide CJK and emoji graphemes. */
export function terminalCellsAfterCursor(value: string, cursor: number): number {
  return graphemeRanges(value.slice(cursor)).reduce((total, { segment }) => total + graphemeCellWidth(segment), 0);
}

/** Count terminal cells occupied by a grapheme-safe slice between two cursor offsets. */
export function terminalCellsBetween(value: string, from: number, to: number): number {
  return terminalCellsAfterCursor(value.slice(from, to), 0);
}
