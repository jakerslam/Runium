# Large project source export

## Scope and limits

Browser source ZIP downloads run in a dedicated worker. They emit ZIP entries incrementally and the UI collects transferred chunks only until the archive closes. Cancel terminates the worker and discards incomplete output. The browser still needs memory for the project, worker message, and final download Blob. This is not a filesystem streaming download.

The worker accepts up to 20,000 total ZIP entries and 256 MiB of decoded content. Archive output is bounded to 272 MiB. The corresponding ZIP import compressed limit is 272 MiB, allowing room for ZIP overhead and incompressible assets. Import retains its expanded-content and metadata limits. Browser memory and disk availability can impose lower limits.

Binary assets are stored without recompression. Text uses fast DEFLATE. Nonempty directories are represented by their file paths. Paths and binary contents are preserved; known secret-bearing configuration paths remain intentionally excluded from portable source exports. The download asks for confirmation when any such paths are present. The project itself is unchanged. ZIP preserves files and empty directories, not filesystem permissions, symlinks, or original timestamps.

Project-wide actions load missing bodies against the stored revision. Unloaded files, unsafe or conflicting paths, invalid binary data, and oversized archives fail explicitly. No download is offered until the complete archive is available. The existing synchronous agent/MCP archive paths retain their smaller limits and return errors for oversized requests.

## Verification

The browser regression imports 3,214 files, reloads the workspace, exports through the menu, checks source content in the downloaded ZIP, and reloads again. Unit coverage includes Unicode, BOM, binary assets, empty folders, unloaded bodies, duplicate paths, path traversal and limits.

An opt-in benchmark reads tracked project files and verifies every exported path and SHA-256 using Python's independent ZIP reader. Run `RUNIUM_LARGE_EXPORT_BENCH=1 pnpm exec vitest run src/runtime/codeStudioLargeArchive.bench.test.ts`. Set `RUNIUM_LARGE_EXPORT_BENCH_OUTPUT` to a temporary JSON output path to record measurements.

On the development Mac, the initial 3,228-file tracked snapshot produced a 128,781,316-byte archive in 10,977 ms. Process RSS after verification was 652 MiB. This measures the Node test process, including fixture materialization and verification, and does not establish browser peak memory or a cross-device performance guarantee.
