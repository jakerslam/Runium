# GitHub workflow

Open Advanced Dev > Git workspace. Connect using a fine-grained GitHub token with Contents read/write for the selected repository, or omit it for public reads. Tokens are held in component memory only; reconnect after closing the panel. Import creates a separate project. Review changes, pull, resolve conflicting paths, and explicitly confirm a push. GitHub comparison opens the upstream PR interface.

Push creates a Git tree and commit from the current editor snapshot, then updates the branch without force. A changed upstream ref blocks pushing. Network failures may leave unreachable Git objects; inspect the branch before retrying. Pull uses a conservative file-level three-way comparison; simultaneous changes to the same file require manual editing or choosing one side. Local Git staging and GitHub snapshot pushes are separate workflows. Renames are represented as deletion plus addition. Symlinks and submodules are rejected. Browser storage contains imported project contents, including private files; use a trusted device. No token is included in project metadata.

GitHub API tests use controlled responses; a live authenticated push requires a user-controlled repository and token. The compiler's existing graph cache, cancellation, source maps and plugin pipeline remain in place.
