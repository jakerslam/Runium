# Persistence and recovery

Browser saves reconcile changed projects against the tab's last known versions inside one IndexedDB transaction. Unchanged projects and projects created elsewhere are preserved. Conflicting edits or deletions abort the transaction. Studio reports a failed save and offers source export. If loading fails, autosave is paused to protect the existing store. Snapshots remain a separate transaction and can fail after source has been saved.

The private companion stores a versioned workspace registry in its private parent. It contains workspace locations and file hashes, with no reusable tokens. Restarting the companion restores associations, never execution grants or running processes. Pair again to access a workspace. Dependencies must be authorized again after restart.

Synchronization preflights revisions and saves the original bytes of changed files before writing a journal. Individual replacements are atomic where supported. A multi-file update can still be interrupted. Pending journals block further synchronization and execution. After pairing, review the journal and explicitly confirm rollback. Rollback checks each affected file against its before and after hashes, verifies backup bytes, and refuses unrelated edits. Stop owned processes first. An interruption during rollback can be retried after review.

The journal and registry are local recovery aids, not a filesystem transaction or an OS sandbox. Same-user filesystem races remain possible. Keep independent exports and review retained recovery directories before removing them. The interruption test injects a failure after the first write, restarts the service and checks conflict detection and rollback.

## Workspace size

The 500-file, 24 MiB source and 4 MiB per-file limits bound in-memory decoding, hashing, full JSON requests and recovery work. They are implementation safeguards, not a security boundary for executed code. Runium's own repository exceeds the file limit. A future source-only manifest with bounded batches and revision deltas could support larger workspaces. The present implementation retains the limits until transfer, memory and recovery behavior can be measured.
