import { completionStatus, hasNextSnippetField, hasPrevSnippetField } from "@codemirror/autocomplete";
import { Prec, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, keymap, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { localCompletion } from "../../runtime/localCompletionService";
import { validateLocalSuggestion } from "../../runtime/localCompletionProtocol";
import { selectCompletionContext } from "../../runtime/studioCompletionContext";
import { localCompletionMetrics } from "../../runtime/localCompletionMetrics";

class GhostText extends WidgetType {
  constructor(readonly text: string) { super(); }
  eq(other: GhostText) { return this.text === other.text; }
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-local-ghost";
    span.textContent = this.text;
    span.setAttribute("aria-hidden", "true");
    return span;
  }
  ignoreEvent() { return true; }
}
type Suggestion = { position: number; text: string; doc: object };
const setGhost = StateEffect.define<Suggestion | null>();
const ghostField = StateField.define<Suggestion | null>({
  create: () => null,
  update(value, transaction) {
    if (transaction.docChanged || transaction.selection) value = null;
    for (const effect of transaction.effects) if (effect.is(setGhost)) value = effect.value;
    return value;
  },
  provide: field => EditorView.decorations.from(field, value => {
    if (!value) return Decoration.none;
    return Decoration.set([Decoration.widget({ widget: new GhostText(value.text), side: 1 }).range(value.position)]);
  }),
});

class LocalSuggestions {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private abort: AbortController | null = null;
  private destroyed = false;
  private acceptedAt = 0;
  private unsubscribe: () => void;
  constructor(readonly view: EditorView) {
    this.unsubscribe = localCompletion.subscribe(() => {
      if (!localCompletion.getSnapshot().enabled) {
        this.cancel();
        queueMicrotask(() => { if (!this.destroyed) this.clear(); });
      }
    });
  }
  private cancel() {
    clearTimeout(this.timer);
    this.abort?.abort();
    this.abort = null;
  }
  clear() {
    if (this.view.state.field(ghostField, false)) this.view.dispatch({ effects: setGhost.of(null) });
  }
  update(update: ViewUpdate) {
    if (this.acceptedAt && update.docChanged) {
      if (Date.now() - this.acceptedAt < 5000 && update.transactions.some(tr => tr.isUserEvent("undo"))) localCompletionMetrics.record("reverted");
      this.acceptedAt = 0;
    }
    if (update.docChanged || update.selectionSet || update.focusChanged) {
      this.cancel();
      if (!update.view.hasFocus) {
        queueMicrotask(() => { if (!this.destroyed && !this.view.hasFocus) this.clear(); });
        return;
      }
      if (localCompletion.getSnapshot().automatic && localCompletion.getSnapshot().enabled && (update.docChanged || update.selectionSet)) {
        this.timer = setTimeout(() => { void this.request(false); }, 650);
      }
    }
    if (completionStatus(update.state) !== null && update.state.field(ghostField, false)) {
      queueMicrotask(() => { if (!this.destroyed) this.clear(); });
    }
  }
  async request(manual: boolean) {
    this.cancel();
    const state = this.view.state;
    if (this.destroyed || !localCompletion.getSnapshot().enabled || !this.view.hasFocus ||
      state.readOnly || !state.selection.main.empty || completionStatus(state) !== null) return;
    const position = state.selection.main.head;
    if (position < 8 || !state.doc.sliceString(Math.max(0, position - 128), position).trim()) return;
    const abort = new AbortController();
    this.abort = abort;
    const started = performance.now();
    const start = Math.max(0, position - 768);
    const nearby = state.doc.sliceString(start, Math.min(state.doc.length, position + 256));
    const context = selectCompletionContext(nearby, position - start, this.view.contentDOM.getAttribute("aria-label") ?? "code", localCompletion.getSnapshot().strategy);
    const suggestion = await localCompletion.suggest(context, abort.signal);
    if (this.destroyed || abort.signal.aborted || this.view.state.doc !== state.doc ||
      this.view.state.selection.main.head !== position || !this.view.hasFocus || completionStatus(this.view.state) !== null ||
      (!manual && performance.now() - started > 1500)) return;
    // Inline widgets remain on the current line. Ignore output that starts with a line break.
    const text = validateLocalSuggestion(suggestion, context.prefix);
    if (text.trim()) {
      this.view.dispatch({ effects: setGhost.of({ position, text, doc: state.doc }) });
      localCompletionMetrics.record("shown", performance.now() - started);
    }
  }
  accept() {
    const state = this.view.state;
    const ghost = state.field(ghostField, false);
    if (!ghost || state.readOnly || ghost.doc !== state.doc || ghost.position !== state.selection.main.head ||
      !state.selection.main.empty || completionStatus(state) !== null || hasNextSnippetField(state) || hasPrevSnippetField(state)) return false;
    localCompletionMetrics.record("accepted", ghost.text.length);
    this.view.dispatch({ changes: { from: ghost.position, insert: ghost.text }, selection: { anchor: ghost.position + ghost.text.length }, userEvent: "input.complete" });
    this.acceptedAt = Date.now();
    return true;
  }
  dismiss() {
    this.cancel();
    if (!this.view.state.field(ghostField, false)) return false;
    this.clear();
    localCompletionMetrics.record("dismissed");
    return true;
  }
  destroy() {
    this.destroyed = true;
    this.cancel();
    this.unsubscribe();
  }
}
export const localSuggestionPlugin = ViewPlugin.fromClass(LocalSuggestions);
export function clearLocalSuggestion(view: EditorView) {
  if (view.state.field(ghostField, false)) view.dispatch({ effects: setGhost.of(null) });
}
export function localCompletionExtension() {
  return [
    ghostField, localSuggestionPlugin,
    EditorView.theme({ ".cm-local-ghost": { opacity: ".48", fontStyle: "normal", whiteSpace: "pre", pointerEvents: "none" } }),
    Prec.highest(keymap.of([
      { key: "Mod-Alt-Space", run: view => {
        if (!localCompletion.getSnapshot().enabled || completionStatus(view.state) !== null) return false;
        void view.plugin(localSuggestionPlugin)?.request(true);
        return true;
      } },
      { key: "Tab", run: view => view.plugin(localSuggestionPlugin)?.accept() ?? false },
      { key: "Escape", run: view => view.plugin(localSuggestionPlugin)?.dismiss() ?? false },
    ])),
  ];
}
