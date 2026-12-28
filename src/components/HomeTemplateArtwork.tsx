import { useEffect, useState, type ReactNode } from "react";
import type { PRESETS } from "./Utilities/codePlaygroundHelpers";

const bootstrapUrl = "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css";

/** Render authored HTML in a sandbox. Only bundled, known styles are included. */
export function HomeTemplateArtwork({ preset, icon, expanded = false }: {
  preset: typeof PRESETS[string]; icon: ReactNode; expanded?: boolean;
}) {
  const html = preset.files?.find(file => /\.html?$/i.test(file.name))?.content ?? preset.html;
  const css = preset.files?.find(file => /\.css$/i.test(file.name))?.content ?? preset.css;
  const resources = preset.playground?.resources?.filter(resource => resource.enabled && resource.kind === "css") ?? [];
  const needsBootstrap = resources.some(resource => resource.url === bootstrapUrl);
  const unsupportedStyle = resources.some(resource => resource.url !== bootstrapUrl);
  const [bootstrap, setBootstrap] = useState("");
  useEffect(() => {
    if (!needsBootstrap) return;
    let cancelled = false;
    void import("../assets/home/bootstrap-5.3.3.min.css?raw").then(module => {
      if (!cancelled) setBootstrap(module.default);
    }).catch(() => { /* Keep the source preview if the stylesheet cannot load. */ });
    return () => { cancelled = true; };
  }, [needsBootstrap]);
  const isDocument = /<(?:main|section|div|h[1-6]|article|form|svg|canvas|button)[\s>]/i.test(html)
    && !preset.packages?.length && !/<[A-Z][A-Za-z]+[\s/>]/.test(html)
    && !unsupportedStyle && (!needsBootstrap || !!bootstrap);
  const safeCss = (bootstrap + "\n" + css).replace(/<\/style/gi, "<\\/style");
  const document = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><style>' + safeCss + '</style>' + html;
  return <div className={"home-starter-art" + (expanded ? " is-expanded" : "")} aria-hidden="true">
    {isDocument ? <iframe title="Static starter preview" tabIndex={-1} sandbox="" srcDoc={document}/> :
      <div className="home-starter-code"><span className="home-code-dots">{icon} Source preview</span><code>{(preset.files?.find(file => /\.[jt]sx?$/i.test(file.name))?.content || html || css || "// Start building here").split("\n").filter(line => line.trim()).slice(0, 4).map((line, index) => <span key={index}><b>{index + 1}</b>{line.slice(0, 60)}</span>)}</code></div>}
  </div>;
}
