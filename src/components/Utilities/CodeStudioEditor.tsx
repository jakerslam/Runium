"use client";

import { MobileCodeInput } from "./MobileCodeInput";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StudioEditorContextMenu, type StudioEditorMenuAction } from "./StudioEditorContextMenu";
import { clearLocalSuggestion, localCompletionExtension } from "./localCompletionExtension";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, snippetCompletion, type CompletionContext } from "@codemirror/autocomplete";
import { readStudioSnippets, STUDIO_SNIPPET_FILE } from "./studioSnippets";
import { addCursorAbove, addCursorBelow, defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory, toggleTabFocusMode } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html, autoCloseTags } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentUnit, StreamLanguage, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { pug } from "@codemirror/legacy-modes/mode/pug";
import { stylus } from "@codemirror/legacy-modes/mode/stylus";
import { lintGutter, linter, setDiagnostics } from "@codemirror/lint";
import { expand as expandEmmet } from "@emmetio/expand-abbreviation";
import { search, searchKeymap, selectSelectionMatches } from "@codemirror/search";
import type { StudioLanguageQuery, StudioLanguageResult, TypeScriptDiagnostic } from "./codeStudioTypeScriptService";
import { Compartment, EditorSelection, EditorState, StateEffect, StateField } from "@codemirror/state";
import { rectangularSelection, crosshairCursor, drawSelection, hoverTooltip, showTooltip, type Tooltip, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";

type Props = {
  fileId: string;
  name: string;
  syntaxName?: string;
  readOnly?: boolean;
  mobileInput?: boolean;
  value: string;
  fontSize: number;
  wordWrap: boolean;
  indentSize?: number;
  indentStyle?: "spaces" | "tabs";
  editorTheme: "dark" | "light";
  selection?: { from: number; to: number; id: number };
  focusRequest?: number;
  formatRequest: number;
  formatSelection?: boolean;
  formatOnPaste?: boolean;
  automaticFormatting?: boolean;
  formattingFiles?: { name: string; content: string }[];
  typeDiagnostics?: TypeScriptDiagnostic[];
  onChange: (value: string, position: number) => void;
  onCursor: (line: number, column: number) => void;
  onSelectionChange?: (selection: { from: number; to: number; text: string } | null) => void;
  onRun: () => void;
  onFormatRequest: () => void;
  onFormatStatus: (message: string) => void;
  onDiagnostics: (items: { line: number; message: string }[]) => void;
  onOpenFile: (name: string) => boolean;
  onOpenSymbol: (position: number) => void;
  onLanguageQuery: (kind: StudioLanguageQuery, position: number, completionIndex?: number) => Promise<StudioLanguageResult>;
  onLanguageAction: (kind: "references" | "rename" | "symbols" | "fixes" | "organizeImports" | "typeDefinition" | "implementation" | "incomingCalls" | "outgoingCalls", position: number) => void;
  onAskVibe?: (selection: string) => void;
};

const editorStates = new Map<string, EditorState>();
// Cached CodeMirror states retain their completion sources across remounts.
const snippetFiles = new Map<string, string>();
const editorCompartments = new Map<string, { wrap: Compartment; indent: Compartment; theme: Compartment }>();
const scrollPositions = new Map<string, { top: number; left: number }>();
const setSignatureTip = StateEffect.define<Tooltip | null>();
const signatureTip = StateField.define<Tooltip | null>({
  create: () => null,
  update(value, transaction) {
    if (transaction.docChanged || transaction.selection) value = null;
    for (const effect of transaction.effects) if (effect.is(setSignatureTip)) value = effect.value;
    return value;
  },
  provide: field => showTooltip.from(field),
});

const lightHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.modifier], color: "#a626a4" },
  { tag: [tags.string, tags.special(tags.string)], color: "#a11" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "#6639ba" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "#59636e", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "#6639ba" },
  { tag: [tags.tagName, tags.typeName, tags.className], color: "#006644" },
  { tag: [tags.attributeName, tags.propertyName, tags.variableName], color: "#0550ae" },
  { tag: [tags.operator, tags.punctuation], color: "#424a53" },
]);

const darkHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.modifier], color: "#ff7b72" },
  { tag: [tags.string, tags.special(tags.string)], color: "#a5d6ff" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "#f2cc60" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "#8b949e", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "#d2a8ff" },
  { tag: [tags.tagName, tags.typeName, tags.className], color: "#7ee787" },
  { tag: [tags.attributeName, tags.propertyName, tags.variableName], color: "#79c0ff" },
  { tag: [tags.operator, tags.punctuation], color: "#e6edf3" },
]);

const darkTheme = EditorView.theme({
  ".cm-studio-signature": { padding: "6px 10px", fontFamily: "ui-monospace, monospace", whiteSpace: "pre-wrap" },
  "&": { height: "100%", color: "#d4d4d4", backgroundColor: "#111111" },
  ".cm-content": { minHeight: "100%", padding: "12px 0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
  ".cm-gutters": { background: "#111111", color: "#525252", border: "none", borderRight: "1px solid #262626" },
  ".cm-activeLineGutter, .cm-activeLine": { background: "#191919" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#60a5fa" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "#264f78" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { overflow: "auto", lineHeight: "1.55" },
});
const lightTheme = EditorView.theme({
  ".cm-studio-signature": { padding: "6px 10px", fontFamily: "ui-monospace, monospace", whiteSpace: "pre-wrap" },
  "&": { height: "100%", color: "#24292f", backgroundColor: "#ffffff" },
  ".cm-content": { minHeight: "100%", padding: "12px 0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
  ".cm-gutters": { background: "#f6f8fa", color: "#8c959f", border: "none", borderRight: "1px solid #d8dee4" },
  ".cm-activeLineGutter, .cm-activeLine": { background: "#f3f6fa" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#0969da" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "#b6d7ff" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { overflow: "auto", lineHeight: "1.55" },
}, { dark: false });

type FormattingProjectFile = { name: string; content: string };
function formatEditorDocument(
  view: EditorView,
  editorName: string,
  formatSelection: boolean,
  projectFiles: FormattingProjectFile[],
  reportStatus: (message: string) => void,
) {
  if (formatSelection && view.state.selection.main.empty) {
    reportStatus("Select code first to format a selection.");
    return;
  }
  const source = view.state.doc.toString();
  const selection = view.state.selection.main;
  void import("./codeStudioFormatting").then(({ formatCode }) => formatCode(source, editorName, selection.head, {
    projectFiles,
    range: formatSelection ? { from: selection.from, to: selection.to } : undefined,
  })).then(async ({ formatted }) => {
    if (!view.dom.isConnected || view.state.doc.toString() !== source) {
      reportStatus("Document changed while formatting. Run Format again.");
      return;
    }
    const { mapCursorOffset } = await import("./codeStudioFormatting");
    if (!view.dom.isConnected || view.state.doc.toString() !== source || formatted === source) return;
    const selection = EditorSelection.create(view.state.selection.ranges.map(range =>
      EditorSelection.range(mapCursorOffset(source, formatted, range.anchor), mapCursorOffset(source, formatted, range.head))
    ), view.state.selection.mainIndex);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: formatted }, selection, userEvent: "input.format", annotations: isolateHistory.of("full") });
    reportStatus(formatSelection ? "Formatted selection" : "Formatted document");
  }).catch((error: unknown) => {
    reportStatus(error instanceof Error ? error.message : "Could not format this file.");
  });
}

export function CodeStudioEditor({ fileId, name, syntaxName, readOnly = false, mobileInput = false, value, fontSize, wordWrap, indentSize = 2, indentStyle = "spaces", editorTheme, selection, focusRequest, formatRequest, formatSelection = false, formatOnPaste = false, automaticFormatting = false, formattingFiles = [], typeDiagnostics, onChange, onCursor, onSelectionChange, onRun, onFormatRequest, onFormatStatus, onDiagnostics, onOpenFile, onOpenSymbol, onLanguageQuery, onLanguageAction, onAskVibe }: Props) {
  snippetFiles.set(fileId, formattingFiles.find(file => file.name === STUDIO_SNIPPET_FILE)?.content ?? "");
  if (snippetFiles.size > 1024) snippetFiles.delete(snippetFiles.keys().next().value!);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  useEffect(() => {
    if (!mobileInput) return;
    let frame = 0;
    const revealCursor = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const view = viewRef.current;
        if (view?.hasFocus) view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: "nearest", x: "nearest" }) });
      });
    };
    window.addEventListener("runium-mobile-keyboard", revealCursor);
    window.addEventListener("resize", revealCursor);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("runium-mobile-keyboard", revealCursor);
      window.removeEventListener("resize", revealCursor);
    };
  }, [mobileInput]);
  const pendingValues = useRef<string[]>([]);
  const syncingValue = useRef(false);
  const [tabFocus, setTabFocus] = useState(false);
  const callbacks = useRef({ onChange, onCursor, onSelectionChange, onRun, onFormatRequest, onFormatStatus, onDiagnostics, onOpenFile, onOpenSymbol, onLanguageQuery, onLanguageAction, formatOnPaste, automaticFormatting, formattingFiles });
  const compartments = useMemo(() => {
    const key = `${fileId}:${(syntaxName ?? name).split(".").at(-1)?.toLowerCase()}`;
    let value = editorCompartments.get(key);
    if (!value) {
      value = { wrap: new Compartment(), indent: new Compartment(), theme: new Compartment() };
      editorCompartments.set(key, value);
    }
    return value;
  }, [fileId, syntaxName, name]);
  const { wrap: wrapCompartment, indent: indentCompartment, theme: themeCompartment } = compartments;
  callbacks.current = { onChange, onCursor, onSelectionChange, onRun, onFormatRequest, onFormatStatus, onDiagnostics, onOpenFile, onOpenSymbol, onLanguageQuery, onLanguageAction, formatOnPaste, automaticFormatting, formattingFiles };
  const editorName = syntaxName ?? name;
  const language = useMemo(() => {
    const lowerName = editorName.toLowerCase();
    return lowerName.endsWith(".py") ? python() : lowerName.endsWith(".pug") ? StreamLanguage.define(pug) : lowerName.endsWith(".styl") ? StreamLanguage.define(stylus) : /\.(md|markdown)$/.test(lowerName) ? markdown() : lowerName.endsWith(".html") || lowerName.endsWith(".htm") ? html() : /\.(css|scss|sass|less)$/.test(lowerName) ? css() : /\.[cm]?[jt]sx?$/.test(lowerName) ? javascript({ jsx: /\.[jt]sx$/.test(lowerName), typescript: /\.[cm]?tsx?$/.test(lowerName) }) : [];
  }, [editorName]);
  const snippetOptions = (context: CompletionContext) => {
    const word = context.matchBefore(/[\w$-]*/);
    if (!word || (!context.explicit && word.from === word.to)) return null;
    const snippets = readStudioSnippets([{ name: STUDIO_SNIPPET_FILE, content: snippetFiles.get(fileId) ?? "" }], editorName);
    if (!snippets.length) return null;
    return { from: word.from, options: snippets.map(item => snippetCompletion(item.template, {
      label: item.prefix, detail: item.name, info: item.description, type: "keyword",
    })) };
  };
  const emmetSyntax = /\.(css|scss|sass|less)$/.test(editorName.toLowerCase()) ? "css" : /\.html?$/.test(editorName.toLowerCase()) ? "html" : null;

  useEffect(() => {
    if (!hostRef.current) return;
    pendingValues.current = [];
    const cacheKey = `${fileId}:${editorName.split(".").at(-1)?.toLowerCase()}`;
    const savedState = editorStates.get(cacheKey);
    let signatureTimer: ReturnType<typeof setTimeout> | undefined;
    let automaticFormatTimer: ReturnType<typeof setTimeout> | undefined;
    const extensions = [
        EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly), EditorState.allowMultipleSelections.of(true),
        lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), foldGutter(), rectangularSelection(), crosshairCursor(), drawSelection(), bracketMatching(), closeBrackets(), history(),
        ...(/\.html?$/.test(editorName.toLowerCase()) ? [autoCloseTags] : []),
        lintGutter(), ...(/\.[cm]?tsx?$/i.test(name) ? [] : [linter((view) => {
          const diagnostics: { from: number; to: number; severity: "error"; message: string }[] = [];
          syntaxTree(view.state).iterate({ enter: (node) => {
            if (node.type.isError) diagnostics.push({ from: node.from, to: Math.max(node.to, node.from + 1), severity: "error", message: "Unable to parse this syntax here." });
          } });
          callbacks.current.onDiagnostics(diagnostics.map((diagnostic) => ({ line: view.state.doc.lineAt(diagnostic.from).number, message: diagnostic.message })));
          return diagnostics;
        }, { delay: 350 })]),
        search(), EditorState.languageData.of(() => [{ autocomplete: snippetOptions }]), /\.[cm]?[jt]sx?$/.test(editorName) ? autocompletion({ override: [snippetOptions, async context => {
          const word = context.matchBefore(/[\w$-]*/);
          if (!word || (!context.explicit && word.from === word.to)) return null;
          try {
            const result = await callbacks.current.onLanguageQuery("completion", context.pos);
            return { from: word.from, options: result.completionItems?.map((item, index) => ({
              label: item.name, type: item.kind, detail: item.source,
              info: async () => {
                const details = (await callbacks.current.onLanguageQuery("completionDetails", context.pos, index)).completionDetails;
                if (!details) return null;
                const dom = document.createElement("div"); dom.textContent = [details.detail, details.documentation].filter(Boolean).join("\n"); return dom;
              },
              apply: (view: EditorView, _completion: unknown, from: number, to: number) => {
                const state = view.state;
                void callbacks.current.onLanguageQuery("completionDetails", context.pos, index).then(details => {
                  if (view.state !== state) return;
                  const edits = (details.completionDetails?.changes ?? []).map(edit => ({ from: edit.start, to: edit.start + edit.length, insert: edit.text }));
                  const insertion = { from, to, insert: item.insertText ?? item.name };
                  if (edits.some(edit => edit.from < to && edit.to > from || edit.from === from)) return;
                  view.dispatch({ changes: [...edits, insertion].sort((a, b) => a.from - b.from), userEvent: "input.complete" });
                }).catch(() => undefined);
              },
            })) ?? (result.completions ?? []).map(label => ({ label })) };
          } catch { return null; }
        }] }) : autocompletion(),
        ...(/\.[cm]?[jt]sx?$/.test(editorName) ? [hoverTooltip(async (_view, position) => {
          try {
            const info = await callbacks.current.onLanguageQuery("hover", position);
            const signature = await callbacks.current.onLanguageQuery("signature", position);
            const text = [info.hover, signature.signature].filter(Boolean).join("\n");
            if (!text) return null;
            return { pos: position, create: () => { const dom = document.createElement("div"); dom.style.whiteSpace = "pre-wrap"; dom.textContent = text; return { dom }; } };
          } catch { return null; }
        }), signatureTip, EditorView.updateListener.of(update => {
          if (!update.docChanged && !update.selectionSet) return;
          clearTimeout(signatureTimer);
          const view = update.view;
          const state = update.state;
          const position = state.selection.main.head;
          // Dispatch outside the update cycle and discard stale asynchronous answers.
          signatureTimer = setTimeout(() => { void callbacks.current.onLanguageQuery("signature", position).then(result => {
            if (view.state.doc !== state.doc || view.state.selection.main.head !== position || !view.dom.isConnected) return;
            const tip: Tooltip | null = result.signature ? { pos: position, above: true, create: () => {
              const dom = document.createElement("div"); dom.className = "cm-studio-signature";
              for (const part of result.signatureParts ?? [{ label: result.signature!, active: false }]) {
                const span = document.createElement(part.active ? "strong" : "span"); span.textContent = part.label; dom.appendChild(span);
              }
              return { dom };
            } } : null;
            view.dispatch({ effects: setSignatureTip.of(tip) });
          }).catch(() => undefined); }, 180);
        })] : []),
        language,
        ...(readOnly ? [] : [localCompletionExtension()]),
        indentCompartment.of(indentUnit.of(indentStyle === "tabs" ? "\t" : " ".repeat(indentSize))), wrapCompartment.of(wordWrap ? EditorView.lineWrapping : []), themeCompartment.of([editorTheme === "light" ? lightTheme : darkTheme, editorTheme === "light" ? syntaxHighlighting(lightHighlightStyle, { fallback: true }) : syntaxHighlighting(darkHighlightStyle, { fallback: true })]),
        EditorView.contentAttributes.of({ "aria-label": `Code editor ${name}`, spellcheck: "false" }),
        EditorView.domEventHandlers({ paste: (event, view) => {
          if (!callbacks.current.formatOnPaste || readOnly) return false;
          const pastedText = event.clipboardData?.getData("text/plain");
          if (!pastedText || !/\.(?:[cm]?[jt]sx?|html?|css|scss|sass|less|json|jsonc|md|markdown|ya?ml)$/i.test(editorName)) return false;
          event.preventDefault();
          const range = view.state.selection.main;
          const pastedSource = view.state.doc.sliceString(0, range.from) + pastedText + view.state.doc.sliceString(range.to);
          const pastedCursor = range.from + pastedText.length;
          view.dispatch({ changes: { from: range.from, to: range.to, insert: pastedText }, selection: { anchor: pastedCursor }, userEvent: "input.paste" });
          void import("./codeStudioFormatting").then(({ formatCode }) => formatCode(pastedSource, editorName, pastedCursor, {
            projectFiles: callbacks.current.formattingFiles,
            range: { from: range.from, to: pastedCursor },
          })).then(({ formatted, cursorOffset }) => {
            if (view.state.doc.toString() !== pastedSource || !view.dom.isConnected) return;
            view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: formatted }, selection: { anchor: cursorOffset >= 0 ? cursorOffset : pastedCursor }, userEvent: "input.format.paste" });
          }).catch((error: unknown) => callbacks.current.onFormatStatus(error instanceof Error ? `Pasted code kept as-is: ${error.message}` : "Pasted code kept as-is."));
          return true;
        }, click: (event, view) => {
          if (!event.metaKey && !event.ctrlKey) return false;
          const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
          if (position === null) return false;
          const line = view.state.doc.lineAt(position).text;
          const importPattern = /(?:from\s*|import\s*|require\s*\()\s*["']([^"']+)["']/g;
          for (const match of line.matchAll(importPattern)) {
            const start = (match.index ?? 0) + match[0].lastIndexOf(match[1]);
            if (position < start || position > start + match[1].length || !match[1].startsWith(".")) continue;
            const directory = name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : "";
            const parts = `${directory}/${match[1]}`.split("/").filter(Boolean);
            const normalized: string[] = [];
            for (const part of parts) { if (part === "..") normalized.pop(); else if (part !== ".") normalized.push(part); }
            const path = normalized.join("/");
            const candidates = [path, ...[".js", ".jsx", ".ts", ".tsx", ".json"].map((extension) => `${path}${extension}`), ...["index.js", "index.jsx", "index.ts", "index.tsx"].map((file) => `${path}/${file}`)];
            return candidates.some((candidate) => callbacks.current.onOpenFile(candidate));
          }
          callbacks.current.onOpenSymbol(position);
          return true;
        } }),
        keymap.of([{ key: "Escape", run: view => { view.setTabFocusMode(true); setTabFocus(true); return false; } },
          { key: "Mod-Alt-ArrowUp", run: addCursorAbove }, { key: "Mod-Alt-ArrowDown", run: addCursorBelow },
          { key: "Mod-Shift-l", run: selectSelectionMatches },
          { key: "Mod-m", run: view => { const handled = toggleTabFocusMode(view); setTabFocus(old => !old); return handled; } },
          { key: "Mod-Alt-o", run: view => { callbacks.current.onLanguageAction("organizeImports", view.state.selection.main.head); return true; } },
          { key: "Mod-Shift-a", run: view => { callbacks.current.onLanguageAction("fixes", view.state.selection.main.head); return true; } },
          { key: "F12", run: view => { callbacks.current.onOpenSymbol(view.state.selection.main.head); return true; } },
          { key: "Shift-F10", run: view => { const position = view.state.selection.main.head; const rect = view.coordsAtPos(position); if (!rect) return false; setContextMenu({ x: rect.left, y: rect.bottom, position }); return true; } },
          { key: "Mod-Alt-F12", run: view => { callbacks.current.onLanguageAction("typeDefinition", view.state.selection.main.head); return true; } },
          { key: "F2", run: view => { callbacks.current.onLanguageAction("rename", view.state.selection.main.head); return true; } },
          { key: "Shift-F12", run: view => { callbacks.current.onLanguageAction("references", view.state.selection.main.head); return true; } },
          { key: "Mod-Enter", run: () => { callbacks.current.onRun(); return true; } }, { key: "Mod-Shift-f", run: () => { callbacks.current.onFormatRequest(); return true; } }, { key: "Tab", run: (view) => {
          if (!emmetSyntax) return (indentWithTab.run?.(view) ?? false);
          const cursor = view.state.selection.main.head;
          const line = view.state.doc.lineAt(cursor);
          const abbreviation = line.text.slice(0, cursor - line.from).match(/[\w.#>+*:[\]{}()$@!-]+$/)?.[0];
          if (!abbreviation) return (indentWithTab.run?.(view) ?? false);
          try {
            const expanded = expandEmmet(abbreviation, { syntax: emmetSyntax });
            if (!expanded || expanded === abbreviation) return (indentWithTab.run?.(view) ?? false);
            const from = cursor - abbreviation.length;
            view.dispatch({ changes: { from, to: cursor, insert: expanded }, selection: { anchor: from + expanded.length } });
            return true;
          } catch { return (indentWithTab.run?.(view) ?? false); }
        } }, ...closeBracketsKeymap, indentWithTab, ...defaultKeymap, ...historyKeymap, ...searchKeymap, ...completionKeymap, ...foldKeymap]),
        EditorView.updateListener.of((update) => {
          editorStates.set(cacheKey, update.state);
          if (update.docChanged && !syncingValue.current) {
            const next = update.state.doc.toString();
            pendingValues.current = [...pendingValues.current.slice(-31), next];
            while (pendingValues.current.length > 1 && pendingValues.current.reduce((size, item) => size + item.length, 0) > 4_000_000) pendingValues.current.shift();
            callbacks.current.onChange(next, update.state.selection.main.head);
            clearTimeout(automaticFormatTimer);
            if (callbacks.current.automaticFormatting && !readOnly && update.view.hasFocus
              && !update.transactions.some(transaction => transaction.isUserEvent("input.format") || transaction.isUserEvent("undo") || transaction.isUserEvent("redo"))) {
              automaticFormatTimer = setTimeout(() => {
                const view = viewRef.current;
                if (!view?.hasFocus || !view.dom.isConnected || !callbacks.current.automaticFormatting || view.state.doc.toString() !== next) return;
                void import("./codeStudioFormatting").then(async ({ formatCode, mapCursorOffset }) => {
                  const result = await formatCode(next, editorName, 0, { projectFiles: callbacks.current.formattingFiles });
                  if (!view.dom.isConnected || !view.hasFocus || !callbacks.current.automaticFormatting || view.state.doc.toString() !== next || result.formatted === next) return;
                  const selection = EditorSelection.create(view.state.selection.ranges.map(range =>
                    EditorSelection.range(mapCursorOffset(next, result.formatted, range.anchor), mapCursorOffset(next, result.formatted, range.head))
                  ), view.state.selection.mainIndex);
                  view.dispatch({ changes: { from: 0, to: next.length, insert: result.formatted }, selection, userEvent: "input.format", annotations: isolateHistory.of("full") });
                }).catch(() => { /* Incomplete source remains untouched. */ });
              }, 1800);
            }
          }
          if (update.selectionSet) {
            const cursor = update.state.doc.lineAt(update.state.selection.main.head);
            callbacks.current.onCursor(cursor.number, update.state.selection.main.head - cursor.from + 1);
            const { from, to } = update.state.selection.main;
            callbacks.current.onSelectionChange?.(to > from && to - from <= 20_000
              ? { from, to, text: update.state.doc.sliceString(from, to) } : null);
          }
        }),
    ];
    // Cached states retain undo history, but their listeners belong to the
    // previous editor instance. Reconfigure them for this mounted view.
    const initialState = savedState && savedState.doc.toString() === value
      ? savedState.update({ effects: StateEffect.reconfigure.of(extensions) }).state
      : EditorState.create({ doc: value, extensions });
    const view = new EditorView({
      parent: hostRef.current,
      state: initialState,
    });
    viewRef.current = view;
    const savedScroll = scrollPositions.get(cacheKey);
    const rememberScroll = () => {
      // React may remove the editor before effect cleanup runs. A detached or
      // hidden scroller reports zero and would overwrite the last visible position.
      if (!view.scrollDOM.isConnected || !view.scrollDOM.clientHeight) return;
      scrollPositions.set(cacheKey, { top: view.scrollDOM.scrollTop, left: view.scrollDOM.scrollLeft });
    };
    view.scrollDOM.addEventListener("scroll", rememberScroll, { passive: true });
    let restoreFrame = 0;
    if (savedScroll) {
      restoreFrame = requestAnimationFrame(() => {
        if (!view.dom.isConnected) return;
        view.scrollDOM.scrollTop = savedScroll.top;
        view.scrollDOM.scrollLeft = savedScroll.left;
      });
    }
    return () => {
      cancelAnimationFrame(restoreFrame);
      view.scrollDOM.removeEventListener("scroll", rememberScroll);
      rememberScroll();
      clearTimeout(signatureTimer);
      clearTimeout(automaticFormatTimer);
      clearLocalSuggestion(view);
      editorStates.set(cacheKey, view.state);
      view.destroy();
      viewRef.current = null;
    };
    // Keep each file's editor state and history when switching tabs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId, language, name, editorName, readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    const acknowledged = pendingValues.current.lastIndexOf(value);
    // React may commit an earlier keystroke after the editor has advanced.
    if (acknowledged >= 0) { pendingValues.current.splice(0, acknowledged + 1); return; }
    if (view && view.state.doc.toString() !== value) {
      pendingValues.current = [];
      syncingValue.current = true;
      try { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } }); }
      finally { syncingValue.current = false; }
    }
  }, [value]);

  useEffect(() => {
    if (focusRequest !== undefined) viewRef.current?.focus();
  }, [focusRequest]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !selection) return;
    const from = Math.min(selection.from, view.state.doc.length);
    const to = Math.min(selection.to, view.state.doc.length);
    view.dispatch({ selection: { anchor: from, head: to }, effects: EditorView.scrollIntoView(from, { y: "center" }) });
    view.focus();
  }, [selection]);

  useEffect(() => {
    if (!formatRequest) return;
    const view = viewRef.current;
    if (view) formatEditorDocument(view, editorName, formatSelection, callbacks.current.formattingFiles, callbacks.current.onFormatStatus);
  }, [formatRequest, name, formatSelection]);

  useEffect(() => {
    const reveal = (event: Event) => {
      const location = (event as CustomEvent<{ fileId: string; line: number; column: number }>).detail;
      const view = viewRef.current;
      if (!view || location?.fileId !== fileId) return;
      const line = view.state.doc.line(Math.max(1, Math.min(view.state.doc.lines, location.line)));
      const position = Math.min(line.to, line.from + Math.max(0, location.column - 1));
      view.dispatch({ selection: { anchor: position }, effects: EditorView.scrollIntoView(position, { y: "center" }) });
      view.focus();
    };
    window.addEventListener("runium-reveal-location", reveal);
    return () => window.removeEventListener("runium-reveal-location", reveal);
  }, [fileId]);
  useEffect(() => {
    const handleFormatRequest = (event: Event) => {
      const detail = (event as CustomEvent<{ fileId?: string; selectionOnly?: boolean; projectFiles?: FormattingProjectFile[] }>).detail;
      if (detail?.fileId !== fileId) return;
      const view = viewRef.current;
      if (!view) { callbacks.current.onFormatStatus("Editor is not ready to format this file."); return; }
      formatEditorDocument(view, editorName, Boolean(detail.selectionOnly), detail.projectFiles ?? callbacks.current.formattingFiles, callbacks.current.onFormatStatus);
    };
    window.addEventListener("lycium-code-studio-format-request", handleFormatRequest);
    return () => window.removeEventListener("lycium-code-studio-format-request", handleFormatRequest);
  }, [editorName, fileId]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: wrapCompartment.reconfigure(wordWrap ? EditorView.lineWrapping : []) });
  }, [wordWrap, wrapCompartment]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: themeCompartment.reconfigure([editorTheme === "light" ? lightTheme : darkTheme, editorTheme === "light" ? syntaxHighlighting(lightHighlightStyle, { fallback: true }) : syntaxHighlighting(darkHighlightStyle, { fallback: true })]) });
  }, [editorTheme, themeCompartment]);

  useEffect(() => { viewRef.current?.dispatch({ effects: indentCompartment.reconfigure(indentUnit.of(indentStyle === "tabs" ? "\t" : " ".repeat(indentSize))) }); }, [indentSize, indentStyle, indentCompartment]);
  useEffect(() => { viewRef.current?.dom.style.setProperty("--cm-code-font-size", `${fontSize}px`); }, [fontSize]);
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !/\.[cm]?tsx?$/i.test(name)) return;
    callbacks.current.onDiagnostics([]);
    const doc = view.state.doc;
    const diagnostics = (typeDiagnostics ?? []).filter(item => item.fileName === name && item.line <= doc.lines).map(item => {
      const line = doc.line(Math.max(1, item.line));
      const from = Math.min(line.to, line.from + Math.max(0, item.column - 1));
      const word = /^[\w$]+/.exec(doc.sliceString(from, line.to))?.[0];
      return { from, to: Math.min(line.to, from + (word?.length ?? 1)), severity: "error" as const, message: item.message };
    });
    view.dispatch(setDiagnostics(view.state, diagnostics));
  }, [typeDiagnostics, fileId, name, editorName]);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; position: number } | null>(null);
  const closeContextMenu = useCallback(() => { setContextMenu(null); viewRef.current?.focus(); }, []);
  const menuActions: StudioEditorMenuAction[] = [];
  if (contextMenu) {
    const view = viewRef.current;
    const position = contextMenu.position;
    const language = /\.[cm]?[jt]sx?$/i.test(syntaxName ?? name);
    const selected = Boolean(view && !view.state.selection.main.empty);
    if (language) menuActions.push(
      { label: "Go to definition", shortcut: "F12", run: () => callbacks.current.onOpenSymbol(position) },
      { label: "Find references", shortcut: "Shift+F12", run: () => callbacks.current.onLanguageAction("references", position) },
      { label: "Go to implementation", run: () => callbacks.current.onLanguageAction("implementation", position) },
      { label: "Show incoming calls", run: () => callbacks.current.onLanguageAction("incomingCalls", position) },
      { label: "Show outgoing calls", run: () => callbacks.current.onLanguageAction("outgoingCalls", position) },
      { label: "Rename symbol", shortcut: "F2", disabled: readOnly, run: () => callbacks.current.onLanguageAction("rename", position) },
      { label: "Quick fixes", disabled: readOnly, run: () => callbacks.current.onLanguageAction("fixes", position) },
    );
    if (view) menuActions.push(
      ...(onAskVibe ? [{ label: "Ask Vibe Code", run: () => {
        const range = view.state.selection.main;
        const line = view.state.doc.lineAt(position);
        onAskVibe(view.state.sliceDoc(range.empty ? line.from : range.from, range.empty ? line.to : range.to));
      } }] : []),
      { label: "Copy selection", shortcut: "Mod+C", disabled: !selected, run: () => { void navigator.clipboard?.writeText(view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)).catch(() => {}); } },
      { label: "Select all occurrences", shortcut: "Mod+Shift+L", disabled: !selected, run: () => { selectSelectionMatches(view); } },
      { label: "Format document", shortcut: "Mod+Shift+F", disabled: readOnly, run: () => callbacks.current.onFormatRequest() },
      { label: "Format selection", disabled: !selected || readOnly, run: () => formatEditorDocument(view, name, true, callbacks.current.formattingFiles, callbacks.current.onFormatStatus) },
    );
  }
  return <div className="cp-codemirror-shell" onContextMenu={event => {
    const view = viewRef.current;
    if (!view) return;
    const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (position == null) return;
    event.preventDefault();
    const selection = view.state.selection.main;
    if (position < selection.from || position > selection.to) view.dispatch({ selection: { anchor: position } });
    setContextMenu({ x: event.clientX, y: event.clientY, position });
  }}>
    {contextMenu && <StudioEditorContextMenu x={contextMenu.x} y={contextMenu.y} actions={menuActions} onClose={closeContextMenu} />}
    {tabFocus && <button type="button" className="cp-editor-tab-mode" aria-pressed={tabFocus} title="Tab is moving focus. Click or press Escape to return to indentation." onClick={() => {
      viewRef.current?.setTabFocusMode(false); setTabFocus(false);
    }}>Tab: Move focus</button>}
    <div className="cp-codemirror" ref={hostRef} style={{ fontSize }} />
    {mobileInput && !readOnly && /\.(html?|css|[cm]?[jt]sx?)$/i.test(editorName) && <MobileCodeInput
      language={/\.html?$/i.test(editorName) ? "html" : /\.css$/i.test(editorName) ? "css" : "js"}
      getEditor={() => viewRef.current} />}
  </div>;
}
