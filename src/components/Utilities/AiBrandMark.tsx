import antigravity from "../../assets/brand/antigravity.svg";
import gemini from "../../assets/brand/gemini.svg";
import codex from "../../assets/brand/codex.svg";
import ollama from "../../assets/brand/ollama.svg";
import openrouterLight from "../../assets/brand/openrouter-light.svg";
import openrouterDark from "../../assets/brand/openrouter-dark.svg";
import cursorLight from "../../assets/brand/cursor-light.svg";
import cursorDark from "../../assets/brand/cursor-dark.svg";

export type AiBrand = "google" | "codex" | "ollama" | "openrouter" | "cursor" | "antigravity";

export function AiBrandMark({ brand }: { brand: AiBrand }) {
  const variants = brand === "cursor" ? [cursorLight, cursorDark] : brand === "openrouter" ? [openrouterLight, openrouterDark] : null;
  if (variants) return <span className="rn-ai-mark-variants" aria-hidden="true">
    <img className="rn-ai-mark-light" src={variants[0]} alt="" />
    <img className="rn-ai-mark-dark" src={variants[1]} alt="" />
  </span>;
  if (brand === "ollama") return <span className="rn-ai-image-mark is-ollama" aria-hidden="true" style={{ maskImage: `url("${ollama}")`, WebkitMaskImage: `url("${ollama}")` }} />;
  const src = brand === "antigravity" ? antigravity : brand === "google" ? gemini : codex;
  return <img className="rn-ai-image-mark" src={src} alt="" aria-hidden="true" />;
}
