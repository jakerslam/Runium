/**
 * Runs inside the opaque preview sandbox. Keep this function self-contained:
 * the preview bridge embeds its JavaScript source.
 */
export async function capturePreviewThumbnail(): Promise<string> {
  if (document.readyState !== "complete" || !document.body) throw new Error("Preview is still loading.");
  if (document.fonts) await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 500))]);
  const width = Math.floor(Math.min(window.innerWidth, window.innerHeight * 16 / 9));
  const height = Math.floor(width * 9 / 16);
  if (width < 100 || height < 60) throw new Error("Preview is too small.");
  const source = document.body;
  if (source.querySelector('input[type="password"], input[autocomplete*="password" i], input[autocomplete="one-time-code" i]'))
    throw new Error("Credential screens cannot be captured.");
  const originals = [source, ...source.querySelectorAll<HTMLElement>("*")];
  if (originals.length > 800 || !source.innerText.trim() && !source.querySelector("img, canvas, svg")) throw new Error("No supported visible content.");
  if (source.querySelector('[aria-busy="true"], [role="progressbar"]') || /^loading[. …]*$/i.test(source.innerText.trim())) throw new Error("Preview is loading.");
  const cropLeft = (window.innerWidth - width) / 2;
  const cropTop = (window.innerHeight - height) / 2;
  const hasVisibleContent = originals.some(node => {
    if (node.matches("script, style, link")) return false;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.right <= cropLeft || rect.left >= cropLeft + width
      || rect.bottom <= cropTop || rect.top >= cropTop + height) return false;
    const style = getComputedStyle(node);
    return style.visibility !== "hidden" && style.opacity !== "0"
      && (node.matches("img, canvas, svg") || [...node.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent?.trim()));
  });
  if (!hasVisibleContent) throw new Error("The thumbnail crop has no visible content.");
  const clone = source.cloneNode(true) as HTMLElement;
  const copies = [clone, ...clone.querySelectorAll<HTMLElement>("*")];
  for (let index = 0; index < originals.length; index++) {
    const original = originals[index]!;
    const copy = copies[index]!;
    if (original.matches("script, style, link, iframe, object, embed, video, audio")) { copy.remove(); continue; }
    if (original.matches("input, textarea, select, [contenteditable]")) {
      copy.removeAttribute("value");
      copy.textContent = "";
      if (original instanceof HTMLInputElement) copy.setAttribute("value", "");
    }
    const style = getComputedStyle(original);
    let css = "";
    for (const property of style) {
      const value = style.getPropertyValue(property);
      if (/url\(/i.test(value) && !/url\(["']?data:/i.test(value)) throw new Error("External visual resources cannot be captured safely.");
      css += property + ":" + value + ";";
    }
    copy.setAttribute("style", css + "animation:none!important;transition:none!important;");
    for (const attribute of [...copy.attributes]) if (/^on/i.test(attribute.name)) copy.removeAttribute(attribute.name);
    if (original instanceof HTMLImageElement) {
      if (!original.complete || !original.naturalWidth) throw new Error("Image is not ready.");
      const canvas = document.createElement("canvas");
      canvas.width = original.naturalWidth; canvas.height = original.naturalHeight;
      if (canvas.width * canvas.height > 16000000) throw new Error("Image is too large.");
      const context = canvas.getContext("2d"); if (!context) throw new Error("Canvas unavailable.");
      context.drawImage(original, 0, 0);
      copy.removeAttribute("srcset"); copy.setAttribute("src", canvas.toDataURL("image/png"));
    }
    if (original instanceof HTMLCanvasElement) {
      const image = document.createElement("img");
      image.setAttribute("style", copy.getAttribute("style") ?? "");
      image.src = original.toDataURL("image/png");
      copy.replaceWith(image);
    }
  }
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const markup = new XMLSerializer().serializeToString(clone);
  const background = getComputedStyle(document.documentElement).backgroundColor;
  // Center-crop the actual viewport so content centered in a narrow panel
  // remains visible in the 16:9 card.
  const left = Math.floor((window.innerWidth - width) / 2);
  const top = Math.floor((window.innerHeight - height) / 2);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '"><foreignObject x="-' + left + '" y="-' + top + '" width="' + window.innerWidth + '" height="' + window.innerHeight + '"><div xmlns="http://www.w3.org/1999/xhtml" style="width:' + window.innerWidth + 'px;height:' + window.innerHeight + 'px;overflow:hidden;background:' + background + '">' + markup + '</div></foreignObject></svg>';
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve(); image.onerror = () => reject(new Error("Preview could not be rasterized."));
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
  const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 360;
  const context = canvas.getContext("2d"); if (!context) throw new Error("Canvas unavailable.");
  context.drawImage(image, 0, 0, 640, 360);
  // Some browsers rasterize foreignObject as a solid background. Never replace
  // a useful saved thumbnail with an empty capture.
  const pixels = context.getImageData(0, 0, 640, 360).data;
  const first = [pixels[0], pixels[1], pixels[2], pixels[3]];
  let varied = false;
  for (let index = 4; index < pixels.length; index += 4) {
    if (first.some((value, channel) => Math.abs(pixels[index + channel]! - value!) > 12)) { varied = true; break; }
  }
  if (!varied) throw new Error("The browser produced an empty thumbnail.");
  const result = canvas.toDataURL("image/webp", 0.75);
  if (!/^data:image\/(webp|png);base64,/.test(result) || result.length > 300000) throw new Error("Thumbnail exceeds the storage limit.");
  return result;
}
