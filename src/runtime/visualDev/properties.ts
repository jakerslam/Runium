export const visualProperties = [
  "color", "background-color", "font-size", "font-weight", "font-family", "line-height", "text-align",
  "margin", "padding", "gap", "width", "height", "border-radius", "border-width", "border-color", "border-style",
  "display", "align-items", "justify-content", "flex-direction", "flex-wrap", "align-self",
  "grid-template-columns", "grid-template-rows", "justify-items", "position", "top", "left", "opacity",
  "min-width", "max-width", "min-height", "max-height", "flex-grow", "flex-shrink", "flex-basis", "justify-self",
  "letter-spacing", "text-decoration-line", "white-space", "border-top-left-radius", "border-top-right-radius",
  "border-bottom-left-radius", "border-bottom-right-radius", "box-shadow", "text-shadow", "filter", "rotate", "scale", "transform-origin",
  "row-gap", "column-gap", "translate",
  "align-content", "order", "grid-column", "grid-row",
  "padding-top", "padding-right", "padding-bottom", "padding-left",
  "margin-top", "margin-right", "margin-bottom", "margin-left",
] as const;

export const visualComputedKey = (property: string) => property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
