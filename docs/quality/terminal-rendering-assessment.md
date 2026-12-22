# Terminal rendering assessment

The terminal uses xterm.js with the fit, search and web-links addons. The browser filesystem backend provides a bounded command environment. It does not run arbitrary processes or provide a PTY.

## Review

The rendered terminal uses a 12px monospace font, a dark palette, a colored project/path prompt, a blinking cursor and explicit selection colors. ANSI styling is used for the prompt and errors. A long project name can reduce font size to 11px. The xterm renderer handles selection and scrolling. The input layer tracks grapheme boundaries and terminal cell widths for cursor movement and wrapped lines.

The integrated terminal sits in the bottom workbench group by default. Session tabs and split terminals retain independent input and output. The fit addon responds to host resizing. Search highlights matching output and Escape returns focus to the search trigger. Clipboard paste normalizes line breaks to spaces to prevent accidental execution of a second command.

## Evidence

The focused browser test `e2e/terminal-quality.spec.ts` passed. It created nested directories and a Unicode file, displayed its contents, recalled command history, selected and copied output, pasted multiline text safely, opened separate sessions, split the terminal, resized between 700px and 1440px twenty times, and checked search focus return. No page errors were observed. The screenshot at [terminal-realistic-1440.png](../design/evidence/terminal-realistic-1440.png) records a representative operation.

The terminal input and session service unit suites passed five tests. These checks cover the browser command environment and do not establish full shell compatibility.

## Remaining limits

The browser review did not establish full ANSI escape-sequence compatibility, every Unicode grapheme width, sustained memory behavior, physical touch selection, screen-reader output, or light-theme rendering. The current terminal has a fixed dark theme. Clipboard access depends on browser permission and secure-context support. Long wrapped command editing should receive further real-device review across fonts and zoom levels.
