import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { visualComponents } from "./components";

describe("source component discovery", () => {
  it("discovers exported JSX definitions and resolved static imports without inventing runtime instances", () => {
    const base = makeProject("Components", "website");
    const project = { ...base, files: [
      { id: "card", name: "src/Card.tsx", lang: "js" as const, content: 'export function Card() { return <article>Card</article> }' },
      { id: "app", name: "src/App.tsx", lang: "js" as const, content: 'import { Card as Tile } from "./Card"; export default function App() { return <main><Tile /></main> }' }
    ] };
    const components = visualComponents(project);
    expect(components.map(c => c.name)).toEqual(["Card", "App"]);
    expect(components[0]?.usages).toMatchObject([{ fileId: "app", path: "src/App.tsx" }]);
    expect(components[1]).toMatchObject({ exportName: "default", usages: [] });
  });
  it("ignores ambiguous imports and non-component exports", () => {
    const base = makeProject("Components", "website");
    const project = { ...base, files: [
      { id: "a", name: "Card.tsx", lang: "js" as const, content: 'export const Card = () => <p />; export const Value = 1;' },
      { id: "b", name: "Card.jsx", lang: "js" as const, content: 'export const Card = () => <p />;' },
      { id: "app", name: "App.tsx", lang: "js" as const, content: 'import { Card } from "./Card"; export const App = () => <Card />;' }
    ] };
    expect(visualComponents(project).every(c => !c.usages.length)).toBe(true);
  });
});
