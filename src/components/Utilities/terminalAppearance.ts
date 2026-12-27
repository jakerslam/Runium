import type { ITheme } from "@xterm/xterm";

export function terminalAppearance(theme: "light" | "dark"): ITheme {
  return theme === "light" ? {
    background: "#f3f3f3", foreground: "#242424", cursor: "#454545", cursorAccent: "#f3f3f3",
    selectionBackground: "#c9d9f2", selectionForeground: "#202938",
    black: "#242424", red: "#a52732", green: "#23683c", yellow: "#785400",
    blue: "#2459a6", magenta: "#773ca0", cyan: "#17676a", white: "#555555",
    brightBlack: "#62666d", brightRed: "#b32d3a", brightGreen: "#287545", brightYellow: "#805c00",
    brightBlue: "#285fb5", brightMagenta: "#8543ad", brightCyan: "#176d72", brightWhite: "#404040",
  } : {
    background: "#111111", foreground: "#dedede", cursor: "#b9a4ef", cursorAccent: "#111111",
    selectionBackground: "#45405c", selectionForeground: "#f2effa",
    black: "#242424", red: "#f08086", green: "#88c99a", yellow: "#e3c17d",
    blue: "#82adf1", magenta: "#c89ce8", cyan: "#78c8c8", white: "#dedede",
    brightBlack: "#929292", brightRed: "#ff999e", brightGreen: "#a1d9ae", brightYellow: "#f2d38d",
    brightBlue: "#a0c2ff", brightMagenta: "#d7b0f2", brightCyan: "#99dddd", brightWhite: "#f4f4f4",
  };
}

export function currentTerminalAppearance() {
  return terminalAppearance(document.documentElement.dataset.terminalTheme === "light" ? "light" : "dark");
}
