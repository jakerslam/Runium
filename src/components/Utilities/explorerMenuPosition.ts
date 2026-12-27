export function explorerMenuPosition(rect: DOMRect) {
  const width = 180, height = 170, gap = 4;
  return {
    left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
    top: rect.bottom + gap + height <= window.innerHeight ? rect.bottom + gap : Math.max(8, rect.top - height - gap),
  };
}
