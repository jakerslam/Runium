import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { undoStudioFileOperation, type StudioFileUndo } from "../../components/Utilities/codeStudioUndo";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { applyVisualEdits, type VisualOperation } from "./operations";

/** Temporary interaction values live outside the project until commit. */
export class VisualTransaction {
  private pending: VisualOperation | null = null;
  private undoStack: StudioFileUndo[] = [];
  private redoStack: StudioFileUndo[] = [];
  private busy = false;
  begin(operation: VisualOperation) { if (this.busy) throw new Error("Save in progress."); this.pending = operation; }
  update(operation: VisualOperation) {
    if (!this.pending || this.pending.projectId !== operation.projectId || this.pending.baseRevision !== operation.baseRevision) throw new Error("Interaction baseline changed.");
    this.pending = operation;
  }
  cancel() { if (!this.busy) this.pending = null; }
  private async exclusive<T>(fn: () => Promise<T>): Promise<T> {
    if (this.busy) throw new Error("Save in progress.");
    this.busy = true;
    try { return await fn(); } finally { this.busy = false; }
  }
  async commit(current: () => Promise<SandboxProject>, persist: (before: SandboxProject, after: SandboxProject) => Promise<void>) {
    return this.exclusive(async () => {
      const op = this.pending;
      if (!op) throw new Error("No active interaction.");
      const before = await current();
      if (before.id !== op.projectId || await studioProjectRevisionId(before) !== op.baseRevision) throw new Error("Project changed; select again.");
      let after: SandboxProject;
      if (op.createDocument) {
        const doc = op.createDocument;
        if (op.edits.length || !/^[a-z][a-z0-9-]*\.html$/.test(doc.name) ||
          before.files.some(f => f.name.toLowerCase() === doc.name.toLowerCase() || f.id === doc.id) ||
          before.files.some(f => /\.html?$/i.test(f.name))) throw new Error("A document already exists. Select it instead.");
        after = { ...before, previewDocument: doc.name, files: [...before.files, { ...doc, lang: "html" }] };
      } else after = applyVisualEdits(before, op.edits);
      await persist(before, after);
      this.undoStack = [...this.undoStack, { before, after }].slice(-30);
      this.redoStack = []; this.pending = null;
      return after;
    });
  }
  async reverse(direction: "undo" | "redo", current: () => Promise<SandboxProject>, persist: (before: SandboxProject, after: SandboxProject) => Promise<void>) {
    return this.exclusive(async () => {
      const from = direction === "undo" ? this.undoStack : this.redoStack;
      const to = direction === "undo" ? this.redoStack : this.undoStack;
      const record = from.at(-1);
      if (!record) throw new Error("No visual operation to reverse.");
      const before = await current();
      const after = undoStudioFileOperation(before, record);
      await persist(before, after);
      from.pop(); to.push({ before, after });
      this.pending = null;
      return after;
    });
  }
}
