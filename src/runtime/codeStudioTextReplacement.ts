/** Replace one unambiguous literal fragment without reconstructing the rest of the file. */
export function replaceUniqueText(content: string, oldText: string, newText: string): string {
  const index = content.indexOf(oldText);
  if (!oldText || index < 0 || content.indexOf(oldText, index + 1) >= 0)
    throw new Error("The replacement text must occur exactly once in the attached file.");
  return content.slice(0, index) + newText + content.slice(index + oldText.length);
}
