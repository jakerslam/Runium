import type { ReactNode } from "react";
import { PRESETS } from "./Utilities/codePlaygroundHelpers";

/** Static, isolated previews never execute starter scripts or load external resources. */
export function HomeTemplateArtwork({ preset, icon }: { preset: typeof PRESETS[string]; icon: ReactNode }) {
  const html = preset.files?.find(file => /\.html?$/i.test(file.name))?.content ?? preset.html;
  const css = preset.files?.find(file => /\.css$/i.test(file.name))?.content ?? preset.css;
  const isDocument = /<(?:main|section|div|h[1-6]|article|form|svg|canvas|button)[\s>]/i.test(html) && !preset.packages?.length && !/<[A-Z][A-Za-z]+[\s/>]/.test(html);
  const safeCss = css.replace(/<\/style/gi, "<\\/style");
  const document = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><style>' + safeCss + '</style>' + html;
  return <div className="home-starter-art" aria-hidden="true">
    {isDocument ? <iframe title="Static starter preview" tabIndex={-1} sandbox="" srcDoc={document}/> :
      <div className="home-starter-code"><span className="home-code-dots"><i/><i/><i/></span><code>{(preset.files?.find(file => /\.[jt]sx?$/i.test(file.name))?.content || html || css || "// Start building here").split("\n").filter(line => line.trim()).slice(0, 4).map((line, index) => <span key={index}><b>{index + 1}</b>{line.slice(0, 34)}</span>)}</code></div>}
    <span className="home-starter-art-icon">{icon}</span>
  </div>;
}
