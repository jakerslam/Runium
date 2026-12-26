import { projectPath, projectDirectories, transferProjectPath, writeProjectText, createProjectDirectory, removeProjectPath } from "./codeStudioFilesystem";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { TerminalCommandBackend, TerminalExecutionResult, TerminalSessionRecord } from "./terminalSessionService";

export interface BrowserTerminalContext {
  project: SandboxProject;
}

export interface BrowserTerminalResult extends TerminalExecutionResult {
  project?: SandboxProject;
}

function tokenize(command: string): string[] {
  const result: string[] = [];
  let value = "";
  let quote: "'" | '"' | null = null;
  let escaping = false;
  for (const character of command) {
    if (escaping) { value += character; escaping = false; continue; }
    if (character === "\\" && quote !== "'") { escaping = true; continue; }
    if (quote) { if (character === quote) quote = null; else value += character; continue; }
    if (character === "'" || character === '"') { quote = character; continue; }
    if (/\s/.test(character)) { if (value) { result.push(value); value = ""; } continue; }
    value += character;
  }
  if (escaping) value += "\\";
  if (quote) throw new Error("Unclosed quote in command.");
  if (value) result.push(value);
  return result;
}

export const resolveProjectPath = projectPath;

const terminalCommands = ["tree", "less", "printf", "history", "env", "printenv", "which", "help", "pwd", "clear", "ls", "cd", "mkdir", "touch", "cat", "echo", "find", "grep", "head", "tail", "wc", "sort", "uniq", "cp", "mv", "rm"];

/** Complete the current unquoted token using only the project filesystem. */
export function completeBrowserTerminal(input: string, cwd: string, project: SandboxProject): { prefix: string; matches: string[] } {
  const match = input.match(/(?:^|[\s|>])([^\s|>"']*)$/);
  if (!match) return { prefix: input, matches: [] };
  const token = match[1];
  const prefix = input.slice(0, input.length - token.length);
  if (!prefix.trim() || /[|>]\s*$/.test(prefix)) return { prefix, matches: terminalCommands.filter(command => command.startsWith(token)).sort() };
  const slash = token.lastIndexOf("/");
  const directory = slash < 0 ? "." : token.slice(0, slash + 1);
  let absolute: string;
  try { absolute = projectPath(directory, cwd); } catch { return { prefix, matches: [] }; }
  const start = absolute === "/" ? "/" : absolute + "/";
  const partial = token.slice(slash + 1);
  const paths = new Map<string, boolean>();
  for (const folder of projectDirectories(project)) if (folder.startsWith(start) && folder !== absolute) {
    const name = folder.slice(start.length).split("/")[0];
    if (name) paths.set(name, true);
  }
  for (const file of project.files) {
    const path = "/" + file.name;
    if (parentPath(path) === absolute) paths.set(basename(path), false);
  }
  return { prefix, matches: [...paths].filter(([name]) => name.startsWith(partial) && !/[\s"'|>]/.test(name))
    .map(([name, folder]) => token.slice(0, slash + 1) + name + (folder ? "/" : "")).sort() };
}

function projectFolders(project: SandboxProject): Set<string> {
  return projectDirectories(project);
}

function relativeToRoot(path: string): string { return path.replace(/^\//, ""); }
function parentPath(path: string): string { const parts = path.split("/").filter(Boolean); parts.pop(); return `/${parts.join("/")}`; }
function basename(path: string): string { return path.split("/").filter(Boolean).at(-1) ?? "/"; }
function languageForPath(path: string): SandboxProject["files"][number]["lang"] {
  const name = path.toLowerCase();
  return name.endsWith(".html") || name.endsWith(".htm") ? "html" : name.endsWith(".css") ? "css" : "js";
}

function executeSingleCommand(command: string, session: Readonly<TerminalSessionRecord>, context: BrowserTerminalContext, stdin: string[] = []): BrowserTerminalResult {
  const args = tokenize(command);
  const [name, ...parameters] = args;
  if (!name) return { cwd: session.cwd, output: [] };
  let project = context.project;
  const cwd = session.cwd || "/";
  const folders = projectFolders(project);
  const target = (path = ".") => resolveProjectPath(path === "~" ? "/" : path, cwd);
  const fileAt = (absolute: string) => project.files.find((file) => `/${file.name}` === absolute);
  const output = (lines: string[] = [], nextCwd = cwd, changed = false): BrowserTerminalResult => ({ cwd: nextCwd, output: lines, ...(changed ? { project } : {}) });

  switch (name) {
    case "help":
      return output([
        "Browser project commands (operate only on this project's virtual files):",
        "  ls [path] · pwd · cd [path] · mkdir [-p] path · touch path",
        "  cat path · cp source destination · mv source destination · rm [-r] path",
        "  find [path] · grep [-i] [-n] text [file] · head/tail [-n count] [file] · wc [-l|-w|-c] [file]",
        "  sort [-r] [file] · uniq [-c] [file] · echo text · clear · help",
        "  tree [path] · less [file] · printf format [values] · history · env · printenv [name] · which command",
        "  Text pipes (|), output redirection (> or >>), clear · help",
        "This is not an operating-system shell. npm, network, and process commands are not available.",
      ]);
    case "history": return output(session.history.map((item, index) => `  ${index + 1}  ${item}`));
    case "env":
    case "printenv": {
      const values: Record<string, string> = { PWD: cwd, RUNIUM_RUNTIME: "browser" };
      if (name === "env" && parameters.length) throw new Error("env: arguments are not supported.");
      if (parameters.length > 1) throw new Error("printenv: expected at most one variable.");
      return output(parameters.length ? (Object.hasOwn(values, parameters[0]) ? [values[parameters[0]]] : []) : Object.entries(values).map(([key, value]) => key + "=" + value));
    }
    case "which":
      if (!parameters.length) throw new Error("which: missing command.");
      return output(parameters.filter(command => terminalCommands.includes(command)).map(command => "browser:" + command));
    case "printf": {
      if (!parameters.length) throw new Error("printf: missing format.");
      let index = 1;
      const format = parameters[0];
      if (format.replace(/%[s%]/g, "").includes("%")) throw new Error("printf: only %s and %% are supported.");
      const text = format.replace(/\\([nt\\])|%[s%]/g, (match, escape: string | undefined) => {
        if (escape) return escape === "n" ? "\n" : escape === "t" ? "\t" : "\\";
        return match === "%%" ? "%" : parameters[index++] ?? "";
      });
      const lines = text.split("\n");
      if (text.endsWith("\n")) lines.pop();
      return output(lines);
    }
    case "tree": {
      if (parameters.length > 1) throw new Error("tree: expected at most one path.");
      const root = target(parameters[0] ?? ".");
      if (!folders.has(root)) throw new Error("tree: directory does not exist.");
      const prefix = root === "/" ? "/" : root + "/";
      const paths = [...new Set([...folders, ...project.files.map(file => "/" + file.name)])]
        .filter(path => path.startsWith(prefix) && path !== root).sort((a, b) => a.localeCompare(b));
      return output([root, ...paths.map(path => {
        const relative = path.slice(prefix.length);
        const parts = relative.split("/");
        return "  ".repeat(parts.length - 1) + (folders.has(path) ? parts.at(-1) + "/" : parts.at(-1));
      })]);
    }
    case "less": {
      if (parameters.length > 1) throw new Error("less: expected at most one file.");
      const file = parameters[0] ? fileAt(target(parameters[0])) : undefined;
      if (parameters[0] && !file) throw new Error("less: file does not exist.");
      if (file?.content.startsWith("data:")) throw new Error("less: binary file.");
      return output(file ? file.content.split("\n") : stdin);
    }
    case "pwd": return output([cwd]);
    case "clear": return { cwd, output: [], clearOutput: true };
    case "ls": {
      const pathArg = parameters.find((parameter) => !parameter.startsWith("-")) ?? ".";
      const directory = target(pathArg);
      if (!folders.has(directory)) throw new Error(`ls: no such directory: ${pathArg}`);
      const prefix = directory === "/" ? "/" : `${directory}/`;
      const entries = new Map<string, boolean>();
      for (const folder of folders) if (folder.startsWith(prefix) && folder !== directory) {
        const child = folder.slice(prefix.length).split("/")[0];
        if (child) entries.set(child, true);
      }
      for (const file of project.files) {
        const absolute = `/${file.name}`;
        if (parentPath(absolute) !== directory) continue;
        entries.set(basename(absolute), false);
      }
      const lines = [...entries].sort(([left], [right]) => left.localeCompare(right)).map(([entry, isFolder]) => `${isFolder ? "\u001b[34m" : ""}${entry}${isFolder ? "/\u001b[0m" : ""}`);
      return output(lines.length ? lines : ["(empty)"]);
    }
    case "cd": {
      if (parameters.length > 1) throw new Error("cd: expected zero or one path.");
      const next = target(parameters[0] ?? "/");
      if (!folders.has(next)) throw new Error(`cd: no such directory: ${parameters[0] ?? "/"}`);
      return output([], next);
    }
    case "mkdir": {
      const recursive = parameters[0] === "-p";
      const paths = parameters.filter(parameter => parameter !== "-p");
      if (!paths.length) throw new Error("mkdir: missing path.");
      for (const path of paths) project = createProjectDirectory(project, target(path), recursive);
      return output(paths.map(path => "created " + path), cwd, true);
    }
    case "touch": {
      if (!parameters.length) throw new Error("touch: missing path.");
      for (const path of parameters) {
        const absolute = target(path);
        const parent = parentPath(absolute);
        if (folders.has(absolute)) throw new Error(`touch: is a directory: ${path}`);
        if (!folders.has(parent)) throw new Error(`touch: parent directory does not exist: ${parent}`);
        if (!fileAt(absolute)) project = { ...project, files: [...project.files, { id: crypto.randomUUID(), name: relativeToRoot(absolute), lang: languageForPath(absolute), content: "" }] };
      }
      return output(parameters.map((path) => `created ${path}`), cwd, true);
    }
    case "cat": {
      if (!parameters.length) throw new Error("cat: missing path.");
      return output(parameters.flatMap((path) => {
        const absolute = target(path);
        const file = fileAt(absolute);
        if (!file) throw new Error(`cat: no such file: ${path}`);
        if (file.content.startsWith("data:")) throw new Error(`cat: ${path} is a binary asset and cannot be printed as text.`);
        return file.content.split("\n");
      }));
    }
    case "echo": return output([parameters.join(" ")]);
    case "find": {
      if (parameters.length > 1) throw new Error("find: expected at most one project path.");
      const root = target(parameters[0] ?? ".");
      if (!folders.has(root) && !fileAt(root)) throw new Error("find: path does not exist.");
      const paths = [...folders, ...project.files.map(file => "/" + file.name)];
      return output(paths.filter(path => path === root || path.startsWith(root === "/" ? "/" : root + "/")).sort());
    }
    case "grep": {
      const rest = [...parameters];
      let ignoreCase = false, lineNumbers = false;
      while (rest[0]?.startsWith("-")) {
        const flag = rest.shift()!;
        if (flag === "-i") ignoreCase = true;
        else if (flag === "-n") lineNumbers = true;
        else if (flag === "-in" || flag === "-ni") { ignoreCase = true; lineNumbers = true; }
        else throw new Error(`grep: unsupported flag: ${flag}`);
      }
      if (rest.length < 1 || rest.length > 2) throw new Error("grep: expected text and optional file.");
      const file = rest[1] ? fileAt(target(rest[1])) : undefined;
      if (rest[1] && !file) throw new Error("grep: file does not exist.");
      if (file?.content.startsWith("data:")) throw new Error("grep: binary file.");
      const needle = ignoreCase ? rest[0].toLowerCase() : rest[0];
      const source = file ? file.content.split("\n") : stdin;
      const matches: string[] = [];
      source.forEach((line, idx) => {
        const hay = ignoreCase ? line.toLowerCase() : line;
        if (hay.includes(needle)) matches.push(lineNumbers ? `${idx + 1}:${line}` : line);
      });
      return output(matches);
    }
    case "wc": {
      const rest = [...parameters];
      let flag = "";
      if (rest[0]?.startsWith("-")) {
        flag = rest.shift()!;
        if (!["-l", "-w", "-c"].includes(flag)) throw new Error(`wc: unsupported flag: ${flag}`);
      }
      if (rest.length > 1) throw new Error("wc: expected at most one file.");
      const file = rest[0] ? fileAt(target(rest[0])) : undefined;
      if (rest[0] && !file) throw new Error("wc: file does not exist.");
      if (file?.content.startsWith("data:")) throw new Error("wc: binary file.");
      const text = file ? file.content : stdin.join("\n");
      const linesCount = file ? file.content.split("\n").length : stdin.length;
      const wordsCount = text.trim() ? text.trim().split(/\s+/).length : 0;
      const bytesCount = text.length;
      const label = rest[0] ? ` ${rest[0]}` : "";
      if (flag === "-l") return output([`${linesCount}${label}`]);
      if (flag === "-w") return output([`${wordsCount}${label}`]);
      if (flag === "-c") return output([`${bytesCount}${label}`]);
      return output([`${linesCount} ${wordsCount} ${bytesCount}${label}`]);
    }
    case "sort": {
      const rest = [...parameters];
      const reverse = rest[0] === "-r" && (rest.shift(), true);
      if (rest[0]?.startsWith("-")) throw new Error(`sort: unsupported flag: ${rest[0]}`);
      if (rest.length > 1) throw new Error("sort: expected at most one file.");
      const file = rest[0] ? fileAt(target(rest[0])) : undefined;
      if (rest[0] && !file) throw new Error("sort: file does not exist.");
      if (file?.content.startsWith("data:")) throw new Error("sort: binary file.");
      const lines = [...(file ? file.content.split("\n") : stdin)].sort((a, b) => a.localeCompare(b));
      if (reverse) lines.reverse();
      return output(lines);
    }
    case "uniq": {
      const rest = [...parameters];
      const withCount = rest[0] === "-c" && (rest.shift(), true);
      if (rest[0]?.startsWith("-")) throw new Error(`uniq: unsupported flag: ${rest[0]}`);
      if (rest.length > 1) throw new Error("uniq: expected at most one file.");
      const file = rest[0] ? fileAt(target(rest[0])) : undefined;
      if (rest[0] && !file) throw new Error("uniq: file does not exist.");
      if (file?.content.startsWith("data:")) throw new Error("uniq: binary file.");
      const source = file ? file.content.split("\n") : stdin;
      const result: string[] = [];
      for (let i = 0; i < source.length; ) {
        let j = i + 1;
        while (j < source.length && source[j] === source[i]) j++;
        result.push(withCount ? `${j - i} ${source[i]}` : source[i]);
        i = j;
      }
      return output(result);
    }
    case "head":
    case "tail": {
      let count = 10;
      const paths = [...parameters];
      if (paths[0] === "-n") {
        if (!/^\d+$/.test(paths[1] ?? "")) throw new Error(name + ": invalid line count.");
        count = Math.min(Number(paths[1]), 100000);
        paths.splice(0, 2);
      }
      if (paths.length > 1) throw new Error(name + ": expected at most one file.");
      const file = paths[0] ? fileAt(target(paths[0])) : undefined;
      if (paths[0] && !file) throw new Error(name + ": file does not exist.");
      if (file?.content.startsWith("data:")) throw new Error(name + ": binary file.");
      const lines = file ? file.content.split("\n") : stdin;
      return output(name === "head" ? lines.slice(0, count) : count ? lines.slice(-count) : []);
    }
    case "cp":
    case "mv": {
      if (parameters.length !== 2) throw new Error(`${name}: expected source and destination paths.`);
      const source = target(parameters[0]);
      const input = target(parameters[1]);
      const destination = folders.has(input) ? projectPath(basename(source), input) : input;
      project = transferProjectPath(project, source, destination, name === "cp" ? "copy" : "move");
      const nextCwd = name === "mv" && (cwd === source || cwd.startsWith(source + "/"))
        ? destination + cwd.slice(source.length) : cwd;
      return output([`${name === "cp" ? "copied" : "moved"} ${parameters[0]} → ${parameters[1]}`], nextCwd, true);
    }
    case "rm": {
      const recursive = parameters[0] === "-r" || parameters[0] === "-rf";
      const paths = recursive ? parameters.slice(1) : parameters;
      if (!paths.length) throw new Error("rm: missing path.");
      let nextCwd = cwd;
      for (const path of paths) {
        const absolute = target(path);
        project = removeProjectPath(project, absolute, recursive);
        if (nextCwd === absolute || nextCwd.startsWith(absolute + "/")) nextCwd = parentPath(absolute);
      }
      return output(paths.map(path => "removed " + path), nextCwd, true);
    }
    default: throw new Error(`${name}: command not available in the browser project environment. Type help for supported commands.`);
  }
}

/** A small project-text pipeline. Operators inside quotes remain literal. */
export function executeBrowserFilesystemCommand(command: string, session: Readonly<TerminalSessionRecord>, context: BrowserTerminalContext): BrowserTerminalResult {
  const segments: string[] = [];
  const operators: string[] = [];
  let quote = "", escaped = false, start = 0;
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (escaped) { escaped = false; continue; }
    if (ch === "\\" && quote !== "'") { escaped = true; continue; }
    if (quote) { if (ch === quote) quote = ""; continue; }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch !== "|" && ch !== ">") continue;
    segments.push(command.slice(start, i).trim());
    const operator = ch === ">" && command[i + 1] === ">" ? ">>" : ch;
    operators.push(operator);
    if (operator === ">>") i++;
    start = i + 1;
  }
  segments.push(command.slice(start).trim());
  if (!operators.length) return executeSingleCommand(command, session, context);
  if (segments.some(segment => !segment) || operators.some((op, i) => op !== "|" && i !== operators.length - 1)) {
    throw new Error("Invalid pipeline or redirection.");
  }
  let project = context.project, cwd = session.cwd, lines: string[] = [], changed = false;
  for (let i = 0; i < segments.length; i++) {
    const previous = operators[i - 1];
    if (previous === ">" || previous === ">>") {
      const paths = tokenize(segments[i]);
      if (paths.length !== 1) throw new Error("Redirection requires one file path.");
      const path = projectPath(paths[0], cwd);
      const existing = project.files.find(file => "/" + file.name === path);
      const text = lines.join("\n") + (lines.length ? "\n" : "");
      project = writeProjectText(project, path, (previous === ">>" ? existing?.content ?? "" : "") + text);
      changed = true;
      lines = [];
      break;
    }
    if ((operators[i] === "|" || previous === "|") && !/^(echo|printf|cat|less|grep|head|tail|find|wc|sort|uniq)(?:\s|$)/.test(segments[i])) {
      throw new Error("Only text commands can be piped.");
    }
    const result = executeSingleCommand(segments[i], { ...session, cwd }, { project }, lines);
    if (result.project) { project = result.project; changed = true; }
    cwd = result.cwd ?? cwd;
    lines = result.output;
  }
  return { cwd, output: lines, ...(changed ? { project } : {}) };
}

export const browserFilesystemBackend: TerminalCommandBackend<BrowserTerminalContext> = {
  descriptor: {
    id: "browser-project-filesystem",
    label: "Browser project filesystem",
    execution: "project-filesystem",
    processExecution: false,
    supportsCancellation: false,
  },
  execute: (command, session, context) => executeBrowserFilesystemCommand(command, session, context),
};
