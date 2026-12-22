# Terminal design and interaction review

See the [latest campaign review](quality/terminal-rendering-assessment.md) for the current candidate and verification boundaries.

## Current architecture

Runium renders its workbench terminal with xterm.js 6 and its Fit, Search, and WebLinks addons. The terminal session service routes commands to a browser project filesystem backend. That backend edits only the active Runium project files; it does not start an operating-system process, install packages, or access a general shell. The help text names this restriction, and the panel footer repeats it.

The terminal is a panel in the shared Advanced Dev activity sidebar. The panel has named in-memory sessions, a two-surface split, search, clear, rename, and close controls. It retains session history and recent output while the same application remains open. Selecting Terminal expands the shared edge group to at least 520px on desktop; switching to another activity restores the prior width. This improves command readability while leaving the editor and preview docked. At 1440px, the preview remains visible but becomes narrow while Terminal is active.

This boundary differs from VS Code's integrated terminal, which starts a full shell in the workspace context and supports several terminal groups, moving terminal tabs, and editor-area placement. Those are useful interaction references; Runium does not claim shell or PTY parity. [VS Code Terminal Basics](https://code.visualstudio.com/docs/terminal/basics) describes its full shell and group workflows. Runium uses xterm.js's [FitAddon](https://xtermjs.org/docs/guides/using-addons/) to keep terminal rows and columns matched to its panel.

## Supported behavior

| Area | Verified behavior | Boundary |
|---|---|---|
| Project filesystem | `help`, `pwd`, `ls`, `cd`, `mkdir`, `touch`, `cat`, `echo`, `find`, `grep`, `head`, `tail`, `cp`, `mv`, `rm`, text pipes and output redirection | Every path is inside the active Runium project; no `npm`, network, or process execution |
| Input | Tab completion, left/right cursor movement, history up/down, grapheme-aware backspace and cursor placement | Multiline clipboard paste is flattened to spaces and remains one command; the virtual command language does not accept multiline scripts |
| Unicode | Text output and edited command input retain emoji, joined emoji graphemes, combining marks, and wide CJK cells | Terminal cell-width handling is intentionally small and covers common wide Unicode ranges |
| Sessions | Create, rename, close, keyboard-switch, and split a second session; each session has its own directory and command history | Sessions and their output live in memory and reset after a full reload |
| Output | ANSI colors, text search, browser links, selection/copy, browser paste, scrollback | xterm keeps 10,000 viewport lines while the session service restores up to 2,000 recent output lines after a view remount |
| Resize | FitAddon recalculates terminal dimensions after host and viewport resizes; the dimensions are exposed as data attributes for regression checks | Resizing was verified in Chromium at desktop and narrow workbench widths; physical touchscreen behavior was not exercised |
| Cancellation | The service aborts a pending backend promise on cancel or session close and discards late results | Current project-file commands complete synchronously; there is no long-running process to stop, so the panel does not advertise a Stop control |

The JavaScript console and Python execution panel are separate Runium tools. They are not shells and are not exposed as terminal session types.

## Changes in this pass

- Reworked command-line redraws to clear the full wrapped command before repainting. Long commands no longer leave stale characters on earlier wrapped rows.
- Enabled xterm bracketed paste and kept a multiline paste inside one command. This avoids executing pasted lines one at a time.
- Moved left and right by grapheme and terminal cell width; backspace removes a complete grapheme rather than half of a surrogate pair or a joined emoji.
- Added Home/End and arrow-key navigation to the terminal session tabs, with roving tab focus.
- Made terminal search Escape close the inline search and return focus to its trigger. The closed input is disabled so it does not remain a hidden tab stop.
- Recorded fitted terminal dimensions on its host so browser coverage can confirm that resize events reached xterm.
- Expanded the shared left group to at least 520px only while Terminal is selected, then restore the user's prior sidebar width on the next activity selection.
- Added unit and browser coverage for history ordering, cancellation and late results, Unicode editing, browser filesystem changes, clipboard copy/paste, sessions, split view, search focus, and repeated resize cycles.

## Evidence and rating

The browser test created a nested project path, wrote and read a Unicode source file, copied terminal output through the clipboard, pasted multiline text as one command, created and switched sessions, split the terminal, searched output, and completed 20 narrow/desktop viewport resize cycles. It also checked that the page emitted no uncaught errors. The screenshot shows the terminal during those project file operations: [terminal-realistic-1440.png](design/evidence/terminal-realistic-1440.png).

Targeted verification on this branch:

- `npm run typecheck` — passed.
- `npm run test -- --run src/runtime/terminalInput.test.ts src/runtime/terminalSessionService.test.ts` — 5 tests passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5197 npm run test:browser -- e2e/terminal-quality.spec.ts` — passed, including 20 paired viewport resize cycles.

| Dimension | Rating | Evidence |
|---|---:|---|
| Terminal input and rendering | 8/10 | Unicode, wrapped-line editing, clipboard, history, output, and FitAddon resize coverage |
| Session and workbench integration | 7/10 | Shared activity sidebar, sessions, split surface, and keyboard navigation work; the terminal cannot move into a bottom/editor area independently |
| Professional terminal capability | 5/10 | This is a bounded project-filesystem command tool, not a shell or PTY |
| Overall terminal appearance and integration | 7/10 | The 520px active width provides room for commands and logs. The preview becomes narrow while the terminal uses that width, and the bounded filesystem shell is still far short of a process terminal |

These scores describe the supported Runium scope and are below the campaign's 9/10 target. The evidence does not justify a higher score while the terminal remains narrow by default and has no general process runtime.

## Remaining closure queue

| Gap | Closure task or justified deferral | Status |
|---|---|---|
| Terminal and preview width tradeoff | Compare the current 520px terminal treatment with an optional bottom/editor-area terminal placement. Keep the Terminal activity entry and shared sidebar behavior, and retain the existing preview when switching away. | Open; product placement choice, current panel stays visible and tested |
| In-memory session restore | Decide whether terminal session names, cwd, history, and output should survive reload. If so, persist bounded terminal state per project and test isolation/recovery. | Deferred; current panel makes no persistence promise |
| Long-running work and Stop | Do not add a Stop button to the current synchronous file command set. If an authorized process/worker runtime is introduced later, define cancellation semantics and test real work termination first. | Deferred with explicit runtime boundary |
| Screen-reader transcript | Evaluate an xterm accessibility addon or an output transcript that gives assistive technology access without flooding announcements. Test with a screen reader before claiming full terminal accessibility. | Open; not covered by this Chromium pass |
| Mobile hardware | Repeat terminal sizing, keyboard, paste, and selection checks on a physical touch device and an on-screen keyboard. | Open; not exercised |
| Long output retention | Align the 10,000-line xterm scrollback with the 2,000-line session restore buffer, or document that scrollback shrinks after panel remount. | Open; current buffers are bounded |
