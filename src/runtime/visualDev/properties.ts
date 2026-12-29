export const visualProperties = [
  "color", "background-color", "font-size", "font-weight", "font-family", "line-height", "text-align",
  "margin", "padding", "gap", "width", "height", "border-radius", "border-width", "border-color", "border-style",
  "display", "align-items", "justify-content", "flex-direction", "flex-wrap", "align-self",
  "grid-template-columns", "grid-template-rows", "justify-items", "position", "top", "left", "opacity",
] as const;

export const visualComputedKey = (property: string) => property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
