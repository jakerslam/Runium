"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Terminal } from "@xterm/xterm";
import { Pencil, Plus, Search, Split, Square, X } from "lucide-react";
import { PanelIconButton, PanelOverflowMenu, PanelToolbar } from "./CodeStudioPanelPrimitives";
import { studioPrompt } from "./RuniumDialog";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { browserFilesystemBackend, completeBrowserTerminal, type BrowserTerminalContext } from "../../runtime/browserFilesystemTerminal";
import { TerminalSessionService, type TerminalSessionRecord } from "../../runtime/terminalSessionService";
import { nextTerminalCursor, previousTerminalCursor, removeTerminalGraphemeBefore, terminalCellsAfterCursor, terminalCellsBetween } from "../../runtime/terminalInput";
import "@xterm/xterm/css/xterm.css";
import { currentTerminalAppearance } from "./terminalAppearance";
import { THEME_CHANGE_EVENT } from "../../runtime/themePreferences";

const services = new Map<string, TerminalSessionService<BrowserTerminalContext>>();

function getProjectTerminal(projectId: string) {
  let service = services.get(projectId);
  if (!service) {
    service = new TerminalSessionService(browserFilesystemBackend);
    services.set(projectId, service);
  }
  return service;
}

interface TerminalSurfaceProps {
  project: SandboxProject;
  session: TerminalSessionRecord;
  service: TerminalSessionService<BrowserTerminalContext>;
  onProjectChange: (project: SandboxProject) => void;
  registerSearch: (sessionId: string, api: { find: (query: string, backwards?: boolean) => void } | null) => void;
}

function TerminalSurface({ project, session, service, onProjectChange, registerSearch }: TerminalSurfaceProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const projectRef = useRef(project);
  const sessionRef = useRef(session);
  const onProjectChangeRef = useRef(onProjectChange);
  const previousClearRevisionRef = useRef(session.clearRevision);
  const inputRef = useRef("");
  const inputCursorRef = useRef(0);
  const renderedLineRef = useRef("");
  const renderedCursorRef = useRef(0);
  const historyIndexRef = useRef(-1);
  const commandSequenceRef = useRef(0);
  const searchRef = useRef<SearchAddon | null>(null);
  projectRef.current = project;
  sessionRef.current = session;
  onProjectChangeRef.current = onProjectChange;

  useEffect(() => {
    if (!hostRef.current) return;
    const terminal = new Terminal({
      allowProposedApi: false,
      convertEol: true,
      cursorBlink: true,
      rightClickSelectsWord: true,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      fontSize: 12,
      scrollback: 10_000,
      theme: currentTerminalAppearance(),
    });
    const fit = new FitAddon();
    const search = new SearchAddon();
    terminal.loadAddon(fit);
    terminal.loadAddon(search);
    terminal.loadAddon(new WebLinksAddon((event, uri) => { event.preventDefault(); window.open(uri, "_blank", "noopener,noreferrer"); }));
    terminal.open(hostRef.current);
    // Establish the column count before xterm parses the initial prompt.
    // Otherwise a narrow, not-yet-fitted buffer can lose part of the first line.
    if (hostRef.current.clientWidth >= 20 && hostRef.current.clientHeight >= 20) {
      try { fit.fit(); } catch { /* ResizeObserver will retry after layout. */ }
    }
    terminal.write("\x1b[?2004h");
    terminal.attachCustomKeyEventHandler((event) => {
      if (event.type !== "keydown" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return true;
      if (event.key.toLowerCase() === "c" && terminal.hasSelection()) {
        const selected = terminal.getSelection();
        if (!selected || !navigator.clipboard?.writeText) return true;
        event.preventDefault();
        void navigator.clipboard.writeText(selected).catch(() => undefined);
        return false;
      }
      if (event.key.toLowerCase() === "v" && navigator.clipboard?.readText) {
        event.preventDefault();
        void navigator.clipboard.readText().then((text) => { if (text) terminal.paste(text); }).catch(() => undefined);
        return false;
      }
      return true;
    });
    terminalRef.current = terminal;
    searchRef.current = search;
    registerSearch(session.id, {
      find: (query, backwards = false) => {
        if (!query.trim()) return;
        if (backwards) searchRef.current?.findPrevious(query);
        else searchRef.current?.findNext(query);
      },
    });
    const sessionAtMount = service.list().find((candidate) => candidate.id === session.id);
    if (sessionAtMount?.output.length) terminal.write(`${sessionAtMount.output.join("\r\n")}\r\n`);
    const promptText = () => `${projectRef.current.name}:${sessionRef.current.cwd} $ `;
    const prompt = () => `\x1b[34m${projectRef.current.name}\x1b[0m:\x1b[36m${sessionRef.current.cwd}\x1b[0m $ `;
    const positionForCells = (cells: number, columns: number) => ({
      row: cells === 0 ? 0 : Math.floor((cells - 1) / columns),
      column: cells === 0 ? 1 : (cells % columns === 0 ? columns : (cells % columns) + 1),
    });
    const redraw = () => {
      const line = inputRef.current;
      const cursor = inputCursorRef.current;
      const columns = Math.max(1, terminal.cols);
      const promptCells = terminalCellsAfterCursor(promptText(), 0);
      const oldCursorCells = promptCells + terminalCellsBetween(renderedLineRef.current, 0, renderedCursorRef.current);
      const oldPosition = positionForCells(oldCursorCells, columns);
      if (oldPosition.row > 0) terminal.write(`\x1b[${oldPosition.row}A`);
      terminal.write(`\r\x1b[J${prompt()}${line}`);
      const endCells = promptCells + terminalCellsAfterCursor(line, 0);
      const cursorCells = promptCells + terminalCellsBetween(line, 0, cursor);
      const endPosition = positionForCells(endCells, columns);
      const cursorPosition = positionForCells(cursorCells, columns);
      const rowsUp = Math.max(0, endPosition.row - cursorPosition.row);
      if (rowsUp > 0) terminal.write(`\x1b[${rowsUp}A`);
      terminal.write(`\x1b[${cursorPosition.column}G`);
      renderedLineRef.current = line;
      renderedCursorRef.current = cursor;
    };
    // Dockview can mount the terminal while its host is only a few pixels wide.
    // Wait for a usable fit before xterm parses the first prompt.
    let promptPainted = false;
    let interacted = false;
    let initialPaintTimer: number | undefined;
    const reportDimensions = () => {
      hostRef.current?.setAttribute("data-terminal-cols", String(terminal.cols));
      hostRef.current?.setAttribute("data-terminal-rows", String(terminal.rows));
    };
    const resize = () => {
      const host = hostRef.current;
      if (!host || host.clientWidth < 20 || host.clientHeight < 20) return;
      try {
        fit.fit();
        if (!promptPainted && terminal.cols >= 20) {
          terminal.write(prompt());
          promptPainted = true;
        }
        terminal.refresh(0, terminal.rows - 1);
        window.clearTimeout(initialPaintTimer);
        if (promptPainted && !interacted) initialPaintTimer = window.setTimeout(() => { if (!interacted) redraw(); }, 300);
        reportDimensions();
      } catch { /* the panel may not have a measurable size yet */ }
    };
    // Dockview can finish a viewport resize one frame after the terminal's
    // ResizeObserver callback. Refit on both signals and defer until layout
    // has settled so xterm does not retain the old column count.
    const scheduleResize = () => requestAnimationFrame(() => requestAnimationFrame(resize));
    const onWindowResize = () => scheduleResize();
    window.addEventListener("resize", onWindowResize);
    const resizeSubscription = terminal.onResize(reportDimensions);
    const observer = new ResizeObserver(scheduleResize);
    observer.observe(hostRef.current);
    scheduleResize();
    let isBracketedPaste = false;
    let bracketedPasteBuffer = "";
    const insertPastedText = (text: string) => {
      const pasted = text.replace(/\r\n?/g, " ").replace(/[\n\t]+/g, " ");
      const cursor = inputCursorRef.current;
      inputRef.current = `${inputRef.current.slice(0, cursor)}${pasted}${inputRef.current.slice(cursor)}`;
      inputCursorRef.current += pasted.length;
      redraw();
    };
    const inputSubscription = terminal.onData((data) => {
      interacted = true;
      const pasteStart = "\x1b[200~";
      const pasteEnd = "\x1b[201~";
      if (isBracketedPaste || data.includes(pasteStart)) {
        let chunk = data;
        if (!isBracketedPaste) {
          chunk = chunk.slice(chunk.indexOf(pasteStart) + pasteStart.length);
          isBracketedPaste = true;
        }
        const end = chunk.indexOf(pasteEnd);
        if (end < 0) {
          bracketedPasteBuffer += chunk;
          return;
        }
        bracketedPasteBuffer += chunk.slice(0, end);
        const pasted = bracketedPasteBuffer;
        bracketedPasteBuffer = "";
        isBracketedPaste = false;
        insertPastedText(pasted);
        return;
      }
      if (data === "\t") {
        const cursor = inputCursorRef.current;
        const completion = completeBrowserTerminal(inputRef.current.slice(0, cursor), sessionRef.current.cwd, projectRef.current);
        if (!completion.matches.length) return;
        if (completion.matches.length > 1) terminal.write(`\r\n${completion.matches.join("  ")}\r\n`);
        const replacement = completion.matches.length === 1 ? completion.prefix + completion.matches[0] : inputRef.current.slice(0, cursor);
        inputRef.current = replacement + inputRef.current.slice(cursor);
        inputCursorRef.current = replacement.length;
        redraw();
        return;
      }
      if (data === "\u001b[D") {
        if (inputCursorRef.current > 0) {
          const previous = previousTerminalCursor(inputRef.current, inputCursorRef.current);
          const cells = terminalCellsBetween(inputRef.current, previous, inputCursorRef.current);
          inputCursorRef.current = previous;
          if (cells > 0) terminal.write(`\x1b[${cells}D`);
          renderedCursorRef.current = previous;
        }
        return;
      }
      if (data === "\u001b[C") {
        if (inputCursorRef.current < inputRef.current.length) {
          const next = nextTerminalCursor(inputRef.current, inputCursorRef.current);
          const cells = terminalCellsBetween(inputRef.current, inputCursorRef.current, next);
          inputCursorRef.current = next;
          if (cells > 0) terminal.write(`\x1b[${cells}C`);
          renderedCursorRef.current = next;
        }
        return;
      }
      if (data.includes("\n") || (data.length > 1 && data.includes("\r"))) {
        // xterm sends a multiline paste as one data event. Keep it as a single
        // command line so a paste cannot accidentally execute each line.
        insertPastedText(data);
        return;
      }
      if (data === "\u001b[A" || data === "\u001b[B") {
        const history = service.list().find((candidate) => candidate.id === session.id)?.history ?? [];
        if (data === "\u001b[A" && history.length) historyIndexRef.current = Math.min(history.length - 1, historyIndexRef.current + 1);
        else if (data === "\u001b[B") historyIndexRef.current = Math.max(-1, historyIndexRef.current - 1);
        inputRef.current = historyIndexRef.current >= 0 ? history[historyIndexRef.current] : "";
        inputCursorRef.current = inputRef.current.length;
        redraw();
        return;
      }
      for (const character of data) {
        if (character === "\r") {
          const command = inputRef.current;
          inputCursorRef.current = command.length;
          redraw();
          terminal.write("\r\n");
          inputRef.current = "";
          inputCursorRef.current = 0;
          renderedLineRef.current = "";
          renderedCursorRef.current = 0;
          historyIndexRef.current = -1;
          if (!command.trim()) { terminal.write(prompt()); continue; }
          const commandSequence = ++commandSequenceRef.current;
          void service.execute(session.id, command, { project: projectRef.current }).then((result) => {
            if (commandSequence !== commandSequenceRef.current) return;
            if (result.project && typeof result.project === "object" && "files" in result.project) onProjectChangeRef.current(result.project as SandboxProject);
            if (result.clearOutput) return;
            if (result.output.length) terminal.write(`${result.output.join("\r\n")}\r\n`);
            terminal.write(prompt(), () => { terminal.refresh(0, terminal.rows - 1); });
          }).catch((error: unknown) => {
            if (commandSequence !== commandSequenceRef.current) return;
            terminal.write(`\x1b[31m${error instanceof Error ? error.message : "Command failed."}\x1b[0m\r\n${prompt()}`);
          });
          continue;
        }
        if (character === "\u007f" || character === "\b") {
          if (inputCursorRef.current > 0) {
            const next = removeTerminalGraphemeBefore(inputRef.current, inputCursorRef.current);
            inputRef.current = next.value;
            inputCursorRef.current = next.cursor;
            redraw();
          }
          continue;
        }
        if (character === "\u0003") {
          commandSequenceRef.current += 1;
          service.cancel(session.id);
          inputCursorRef.current = inputRef.current.length;
          redraw();
          terminal.write("^C\r\n");
          inputRef.current = "";
          inputCursorRef.current = 0;
          renderedLineRef.current = "";
          renderedCursorRef.current = 0;
          terminal.write(prompt(), () => { terminal.refresh(0, terminal.rows - 1); });
          continue;
        }
        if (character === "\u000c") {
          terminal.clear();
          renderedLineRef.current = inputRef.current;
          renderedCursorRef.current = inputCursorRef.current;
          const columns = Math.max(1, terminal.cols);
          const promptCells = terminalCellsAfterCursor(promptText(), 0);
          terminal.write(prompt() + inputRef.current);
          const endCells = promptCells + terminalCellsAfterCursor(inputRef.current, 0);
          const cursorCells = promptCells + terminalCellsBetween(inputRef.current, 0, inputCursorRef.current);
          const endPosition = positionForCells(endCells, columns);
          const cursorPosition = positionForCells(cursorCells, columns);
          const rowsUp = Math.max(0, endPosition.row - cursorPosition.row);
          if (rowsUp > 0) terminal.write(`\x1b[${rowsUp}A`);
          terminal.write(`\x1b[${cursorPosition.column}G`);
          continue;
        }
        if (character >= " " && character !== "\u007f") {
          const cursor = inputCursorRef.current;
          inputRef.current = `${inputRef.current.slice(0, cursor)}${character}${inputRef.current.slice(cursor)}`;
          inputCursorRef.current += character.length;
          redraw();
        }
      }
    });
    return () => {
      window.clearTimeout(initialPaintTimer);
      observer.disconnect();
      window.removeEventListener("resize", onWindowResize);
      resizeSubscription.dispose();
      inputSubscription.dispose();
      terminal.dispose();
      terminalRef.current = null;
      searchRef.current = null;
      registerSearch(session.id, null);
    };
  }, [project.id, session.id, service, registerSearch]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (terminal && session.clearRevision !== previousClearRevisionRef.current) {
      terminal.clear();
      const line = inputRef.current;
      const cursor = inputCursorRef.current;
      const promptText = `${projectRef.current.name}:${session.cwd} $ `;
      const promptCells = terminalCellsAfterCursor(promptText, 0);
      const columns = Math.max(1, terminal.cols);
      const endCells = promptCells + terminalCellsAfterCursor(line, 0);
      const cursorCells = promptCells + terminalCellsBetween(line, 0, cursor);
      const endRow = endCells === 0 ? 0 : Math.floor((endCells - 1) / columns);
      const cursorRow = cursorCells === 0 ? 0 : Math.floor((cursorCells - 1) / columns);
      const cursorColumn = cursorCells === 0 ? 1 : (cursorCells % columns === 0 ? columns : (cursorCells % columns) + 1);
      terminal.write(`\x1b[34m${projectRef.current.name}\x1b[0m:\x1b[36m${session.cwd}\x1b[0m $ ${line}`);
      if (endRow > cursorRow) terminal.write(`\x1b[${endRow - cursorRow}A`);
      terminal.write(`\x1b[${cursorColumn}G`);
      renderedLineRef.current = line;
      renderedCursorRef.current = cursor;
    }
    previousClearRevisionRef.current = session.clearRevision;
  }, [project.name, session.clearRevision, session.cwd]);

  useEffect(() => {
    const updateAppearance = () => {
      if (terminalRef.current) terminalRef.current.options.theme = currentTerminalAppearance();
    };
    window.addEventListener(THEME_CHANGE_EVENT, updateAppearance);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, updateAppearance);
  }, []);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (terminal && terminal.cols > 0) terminal.options.fontSize = project.name.length > 90 ? 11 : 12;
  }, [project.name]);

  return <div className="cs-terminal-surface">
    <div className="cs-terminal-host" ref={hostRef} role="application" aria-label={`Terminal session ${session.name}`} />
  </div>;
}

export function CodeStudioTerminal({ project, onProjectChange }: { project: SandboxProject; onProjectChange: (project: SandboxProject) => void }) {
  const service = useMemo(() => getProjectTerminal(project.id), [project.id]);
  const [sessions, setSessions] = useState<readonly TerminalSessionRecord[]>(() => service.list());
  const [activeId, setActiveId] = useState("");
  const [split, setSplit] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const searchApisRef = useRef(new Map<string, { find: (query: string, backwards?: boolean) => void }>());
  const registerSearch = React.useCallback((sessionId: string, api: { find: (query: string, backwards?: boolean) => void } | null) => {
    if (api) searchApisRef.current.set(sessionId, api);
    else searchApisRef.current.delete(sessionId);
  }, []);
  const find = (query: string, backwards = false) => {
    const targetId = activeId || sessions[0]?.id;
    if (targetId) searchApisRef.current.get(targetId)?.find(query, backwards);
  };
  useEffect(() => {
    const unsubscribe = service.subscribe((next) => {
      setSessions(next);
      setActiveId((current) => current && next.some((session) => session.id === current) ? current : next[0]?.id ?? "");
    });
    if (!service.list().length) service.create("Terminal 1");
    return unsubscribe;
  }, [service]);

  const active = sessions.find((session) => session.id === activeId) ?? sessions[0];
  const splitPeer = split ? sessions.find((session) => session.id !== active?.id) : undefined;
  const visibleSessions = splitPeer && active ? [active, splitPeer] : active ? [active] : [];
  const createSession = () => {
    const next = service.create(`Terminal ${sessions.length + 1}`);
    setActiveId(next.id);
  };
  const closeSession = (id: string) => {
    service.close(id);
    const remaining = service.list().filter((session) => session.id !== id);
    if (!remaining.length) service.create("Terminal 1");
    else if (activeId === id) setActiveId(remaining[0].id);
  };
  const renameActive = async () => {
    if (!active) return;
    const name = await studioPrompt("Terminal session name", active.name);
    if (name?.trim()) service.rename(active.id, name);
  };

  return <section className="cs-terminal" aria-label="Terminal">
    <div className={`cs-terminal-sessionbar${sessions.length <= 1 ? " is-single-session" : ""}`}>
      {sessions.length > 1 && <div className="cs-terminal-sessions" role="tablist" aria-label="Terminal sessions">
        {sessions.map((session) => <div className="cs-terminal-session" key={session.id}>
          <button type="button" role="tab" tabIndex={session.id === activeId ? 0 : -1} aria-selected={session.id === activeId} onClick={() => setActiveId(session.id)} onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
            const tabs = [...(event.currentTarget.closest("[role='tablist']")?.querySelectorAll<HTMLButtonElement>("[role='tab']") ?? [])];
            const current = tabs.indexOf(event.currentTarget);
            if (current < 0 || !tabs.length) return;
            const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
            event.preventDefault();
            tabs[next].focus();
            setActiveId(sessions[next].id);
          }} onDoubleClick={async () => { const next = (await studioPrompt("Terminal session name", session.name))?.trim(); if (next) service.rename(session.id, next); }} title="Double-click to rename">
            <span className={session.status === "running" ? "is-running" : ""} />{session.name}
          </button>
          <button type="button" aria-label={`Close ${session.name}`} title={`Close ${session.name}`} onClick={() => closeSession(session.id)}><X size={11} /></button>
        </div>)}
      </div>}
      <div className="cs-terminal-session-actions">
        <div className={`cs-panel-search cs-terminal-search${searchOpen ? " is-open" : ""}`}><input ref={searchInputRef} aria-label="Search terminal output" type="search" disabled={!searchOpen} placeholder="Find in output" value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); find(event.target.value); }} onKeyDown={(event) => {
          if (event.key === "Enter") find(event.currentTarget.value, event.shiftKey);
          if (event.key === "Escape") {
            event.preventDefault();
            setSearchOpen(false);
            window.requestAnimationFrame(() => searchTriggerRef.current?.focus());
          }
        }} /></div>
        {searchOpen && <><PanelIconButton label="Find previous" onClick={() => find(searchQuery, true)} disabled={!searchQuery.trim()}><span aria-hidden="true">↑</span></PanelIconButton><PanelIconButton label="Find next" onClick={() => find(searchQuery)} disabled={!searchQuery.trim()}><span aria-hidden="true">↓</span></PanelIconButton></>}
        <button ref={searchTriggerRef} type="button" className="cs-panel-icon-button" aria-label={searchOpen ? "Close terminal search" : "Search terminal output"} title={searchOpen ? "Close terminal search" : "Search terminal output"} aria-expanded={searchOpen} onClick={() => {
          if (searchOpen) {
            setSearchOpen(false);
            window.requestAnimationFrame(() => searchTriggerRef.current?.focus());
          } else {
            setSearchOpen(true);
            window.requestAnimationFrame(() => searchInputRef.current?.focus());
          }
        }}><Search size={14} /></button>
        <PanelIconButton label="New terminal session" onClick={createSession}><Plus size={14} /></PanelIconButton>
        <PanelIconButton label={split ? "Unsplit terminals" : "Split terminal"} onClick={() => { if (!split && sessions.length < 2) createSession(); setSplit((value) => !value); }} pressed={split}><Split size={14} /></PanelIconButton>
        <PanelOverflowMenu label="Terminal session actions">
          <button type="button" className="cs-panel-overflow-item" onClick={() => active && service.clear(active.id)}><Square size={13} />Clear terminal</button>
          <button type="button" className="cs-panel-overflow-item" onClick={renameActive}><Pencil size={13} />Rename session</button>
        </PanelOverflowMenu>
      </div>
    </div>
    <div className={`cs-terminal-surface-grid${splitPeer ? " is-split" : ""}`}>
      {visibleSessions.map((session) => <TerminalSurface key={session.id} project={project} session={session} service={service} onProjectChange={onProjectChange} registerSearch={registerSearch} />)}
      {!active && <div className="cs-terminal-empty">No terminal sessions. Create a session to begin.</div>}
    </div>
  </section>;
}
