import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { autocompletion, currentCompletions, completionStatus, startCompletion } from "@codemirror/autocomplete";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { python } from "@codemirror/lang-python";

export async function deterministic(cases: { id: string; language: string; prefix: string; suffix: string; expected: string }[]) {
  const results = [];
  for (const item of cases) {
    const language = item.language === "javascript" ? javascript() : item.language === "typescript" ? javascript({ typescript: true, jsx: true })
      : item.language === "html" ? html() : item.language === "css" ? css() : python();
    const parent = document.createElement("div");
    parent.style.cssText = "position:fixed;left:-10000px;top:0";
    document.body.append(parent);
    const view = new EditorView({ parent, state: EditorState.create({
      doc: item.prefix + item.suffix, selection: { anchor: item.prefix.length },
      extensions: [language, autocompletion({ activateOnTyping: false })],
    }) });
    const start = performance.now();
    startCompletion(view);
    for (let i = 0; i < 20 && completionStatus(view.state) !== "active"; i++) await new Promise(r => setTimeout(r, 20));
    const labels = currentCompletions(view.state).map(option => option.label);
    const token = item.expected.match(/^[\w$-]+/)?.[0] ?? "";
    results.push({ id: item.id, labels: labels.slice(0, 12), expectedToken: token,
      tokenFound: Boolean(token && labels.includes(token)), milliseconds: performance.now() - start });
    view.destroy(); parent.remove();
  }
  return results;
}
