# Runium — Browser Terminal CLI Compatibility Matrix

- **Source commit:** `1ac5538` (`origin/main`)
- **Primary implementation:** `src/runtime/browserFilesystemTerminal.ts`, `src/runtime/terminalSessionService.ts`, `src/runtime/terminalInput.ts`, `src/components/Utilities/CodeStudioTerminal.tsx`
- **Verified suites:**
  - `src/runtime/terminalSessionService.test.ts` — 3/3 passed
  - `src/runtime/terminalInput.test.ts` — 2/2 passed
  - `e2e/terminal-quality.spec.ts` — 1/1 passed (9.4s)

## Supported browser-local commands

| Command | Syntax & flags | Status | Notes / limits |
| --- | --- | --- | --- |
| `help` | `help` | Verified | Lists supported browser project commands and environment boundary |
| `pwd` | `pwd` | Verified | Prints virtual project cwd |
| `clear` | `clear` | Verified | Clears session output buffer |
| `ls` | `ls [path]` | Verified | ANSI-colored directories; ignores flags instead of validating `-a`/`-l` |
| `cd` | `cd [path]` | Verified | Supports `~` (maps to `/`), relative & absolute virtual paths |
| `mkdir` | `mkdir [-p] path...` | Verified | Recursive with `-p`; validates parent existence otherwise |
| `touch` | `touch path...` | Verified | Creates empty file(s); rejects directories and missing parents |
| `cat` | `cat path...` | Verified | Rejects binary `data:` assets |
| `echo` | `echo text...` | Verified | Prints arguments joined by space |
| `find` | `find [path]` | Verified | Lists matching virtual paths sorted; no `-name` flag yet |
| `grep` | `grep text [file]` | Verified | Substring match on file or stdin; no `-i`/`-n`/`-r` flags yet |
| `head` / `tail` | `head|tail [-n count] [file]` | Verified | Default 10 lines; capped at 100,000 |
| `cp` / `mv` | `cp|mv source destination` | Verified | Updates cwd on `mv` of active directory |
| `rm` | `rm [-r|-rf] path...` | Verified | Adjusts cwd if removing active directory |

## Parsing, pipes & redirection

- **Implemented & verified:** single/double quotes, backslash escaping (outside single quotes), text pipes (`|`) across `echo|cat|grep|head|tail|find`, output redirection (`>` and `>>`) to a single project file path, unquoted token Tab completion (commands + virtual paths).
- **Not implemented in browser terminal:** `wc`, `sort`, `uniq`, `printf`, `tree`, `env`, `printenv`, `which`, `&&` conditional chaining, glob expansion, `git` CLI commands in `browserFilesystemTerminal.ts`, and native `npm`/`node`/`python` execution (requires the gated native companion).

## Interaction & session reliability

- **Verified:** Unicode grapheme cursor navigation/deletion (`terminalInput.ts`), newest-first deduplicated session history, cancellation & late-result discarding on session close (`terminalSessionService.ts`), merged single-row header with inline search & `Escape` focus restore (`CodeStudioTerminal.tsx`), single-session tab list hidden.
- **Native execution:** Experimental loopback companion remains disabled in hosted/production builds pending owner security review approval.
