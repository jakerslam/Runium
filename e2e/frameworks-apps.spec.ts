import { expect, test } from "@playwright/test";

const cases = [
  {
    name: "Solid",
    preset: "solidCounter",
    helper: "src/catalog.ts",
    helperSource: 'export const books = ["Atlas", "Orbit", "Signal"];',
    component: "src/Counter.tsx",
    componentSource: `import { createSignal, For } from "solid-js";
import { books } from "./catalog";
export default function Counter() {
  const [query, setQuery] = createSignal("");
  const [saved, setSaved] = createSignal<string[]>([]);
  return <main><label>Find a book <input aria-label="Find a book" value={query()} onInput={event => setQuery(event.currentTarget.value)} /></label>
    <ul><For each={books.filter(book => book.toLowerCase().includes(query().toLowerCase()))}>{book =>
      <li>{book} <button onClick={() => setSaved(current => [...current, book])}>Save {book}</button></li>
    }</For></ul><output>Saved: {saved().join(", ") || "none"}</output></main>;
}`,
  },
  {
    name: "Preact",
    preset: "preactCounter",
    helper: "src/catalog.ts",
    helperSource: 'export const books = ["Atlas", "Orbit", "Signal"];',
    component: "src/Counter.tsx",
    componentSource: `/** @jsxImportSource preact */
import { useState } from "preact/hooks";
import { books } from "./catalog";
export default function Counter() {
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  return <main><label>Find a book <input aria-label="Find a book" value={query} onInput={event => setQuery(event.currentTarget.value)} /></label>
    <ul>{books.filter(book => book.toLowerCase().includes(query.toLowerCase())).map(book =>
      <li key={book}>{book} <button onClick={() => setSaved(current => [...current, book])}>Save {book}</button></li>
    )}</ul><output>Saved: {saved.join(", ") || "none"}</output></main>;
}`,
  },
  {
    name: "Lit",
    preset: "litCounter",
    helper: "src/catalog.js",
    helperSource: 'export const books = ["Atlas", "Orbit", "Signal"];',
    component: "src/counter-card.js",
    componentSource: `import { LitElement, html } from "lit";
import { books } from "./catalog.js";
class CounterCard extends LitElement {
  static properties = { query: { type: String }, saved: { state: true } };
  constructor() { super(); this.query = ""; this.saved = []; }
  render() { return html\`<main><label>Find a book <input aria-label="Find a book" .value=\${this.query} @input=\${event => this.query = event.target.value} /></label>
    <ul>\${books.filter(book => book.toLowerCase().includes(this.query.toLowerCase())).map(book =>
      html\`<li>\${book} <button @click=\${() => this.saved = [...this.saved, book]}>Save \${book}</button></li>\`
    )}</ul><output>Saved: \${this.saved.join(", ") || "none"}</output></main>\`; }
}
customElements.define("counter-card", CounterCard);`,
  },
  {
    name: "React",
    preset: "reactTypescript",
    helper: "catalog.ts",
    helperSource: 'export const books = ["Atlas", "Orbit", "Signal"];',
    component: "App.tsx",
    componentSource: `import { useState } from "react";
import { createRoot } from "react-dom/client";
import { books } from "./catalog";
function App() {
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  return <main><label>Find a book <input aria-label="Find a book" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
    <ul>{books.filter(book => book.toLowerCase().includes(query.toLowerCase())).map(book =>
      <li key={book}>{book} <button onClick={() => setSaved(current => [...current, book])}>Save {book}</button></li>
    )}</ul><output>Saved: {saved.join(", ") || "none"}</output></main>;
}
createRoot(document.getElementById("root")!).render(<App />);`,
  },
  {
    name: "Vue",
    preset: "vueCounter",
    helper: "src/catalog.js",
    helperSource: 'export const books = ["Atlas", "Orbit", "Signal"];',
    component: "src/Counter.vue",
    componentSource: `<script setup>
import { ref, computed } from "vue";
import { books } from "./catalog.js";
const query = ref("");
const saved = ref([]);
const filtered = computed(() => books.filter(book => book.toLowerCase().includes(query.value.toLowerCase())));
function save(book) { saved.value = [...saved.value, book]; }
</script>
<template><main><label>Find a book <input aria-label="Find a book" v-model="query" /></label>
  <ul><li v-for="book in filtered" :key="book">{{ book }} <button @click="save(book)">Save {{ book }}</button></li></ul>
  <output>Saved: {{ saved.join(", ") || "none" }}</output></main></template>`,
  },
  {
    name: "Svelte",
    preset: "svelteCounter",
    helper: "src/catalog.js",
    helperSource: 'export const books = ["Atlas", "Orbit", "Signal"];',
    component: "src/Counter.svelte",
    componentSource: `<script>
import { books } from "./catalog.js";
let query = $state("");
let saved = $state([]);
let filtered = $derived(books.filter(book => book.toLowerCase().includes(query.toLowerCase())));
</script>
<main><label>Find a book <input aria-label="Find a book" bind:value={query} /></label>
  <ul>{#each filtered as book (book)}<li>{book} <button onclick={() => saved = [...saved, book]}>Save {book}</button></li>{/each}</ul>
  <output>Saved: {saved.join(", ") || "none"}</output></main>`,
  },
] as const;

for (const scenario of cases) {
  test(`${scenario.name} multifile app works in preview and static HTML`, async ({ page }) => {
    await page.goto("/workspace");
    const { encoded, html } = await page.evaluate(async scenario => {
      const [{ PRESETS }, { encodeStudioShare }, { buildPlaygroundExport }] = await Promise.all([
        import("/src/components/Utilities/codePlaygroundHelpers.ts"),
        import("/src/runtime/codeStudioShare.ts"),
        import("/src/components/Utilities/playgroundExport.ts"),
      ]);
      const preset = PRESETS[scenario.preset];
      const project = {
        id: `framework-${scenario.preset}`, name: `${scenario.name} catalog`,
        packages: [...(preset.packages ?? [])], entryFile: preset.entryFile,
        files: [
          ...preset.files!.map(file => file.name === scenario.component ? { ...file, content: scenario.componentSource } : { ...file }),
          { id: "catalog", name: scenario.helper, lang: "js" as const, content: scenario.helperSource },
        ],
      };
      return { encoded: encodeStudioShare({ version: 1, project }), html: (await buildPlaygroundExport(project)).html };
    }, scenario);
    await page.goto(`/embed/code-studio?run=auto#code=${encoded}`);
    const preview = page.frameLocator('iframe[title="Example result"]');
    const app = scenario.name === "Lit" ? preview.locator("counter-card") : preview;
    await expect(app.getByRole("button", { name: "Save Atlas" })).toBeVisible({ timeout: 20_000 });
    await app.getByRole("textbox", { name: "Find a book" }).fill("orb");
    await expect(app.getByRole("button", { name: "Save Atlas" })).toHaveCount(0);
    await app.getByRole("button", { name: "Save Orbit" }).click();
    await expect(app.locator("output")).toHaveText("Saved: Orbit");

    expect(html).toContain("catalog");
    await page.route("**/framework-export/index.html", route => route.fulfill({ status: 200, contentType: "text/html", body: html }));
    await page.goto("/framework-export/index.html");
    const exportedApp = scenario.name === "Lit" ? page.locator("counter-card") : page;
    await expect(exportedApp.getByRole("button", { name: "Save Atlas" })).toBeVisible({ timeout: 20_000 });
    await exportedApp.getByRole("textbox", { name: "Find a book" }).fill("sig");
    await exportedApp.getByRole("button", { name: "Save Signal" }).click();
    await expect(exportedApp.locator("output")).toHaveText("Saved: Signal");
  });
}
