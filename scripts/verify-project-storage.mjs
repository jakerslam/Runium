// Run against the Vite development server with RUNIUM_BENCH_URL set to its origin.
import { chromium } from "@playwright/test";
const origin = process.env.RUNIUM_BENCH_URL ?? "http://127.0.0.1:5491";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route(origin + "/storage-verification", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Storage verification</title>" }));
  await page.goto(origin + "/storage-verification");
  const results = await page.evaluate(async () => {
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    const project = { id: "migration", name: "Migration", packages: [], files: [
      { id: "a", name: "src/a.ts", lang: "js", content: "original" },
      { id: "b", name: "assets/a.png", lang: "js", content: "data:image/png;base64,YWJj" }
    ] };
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("lycium-code-studio", 4);
      request.onupgradeneeded = () => request.result.createObjectStore("project-records", { keyPath: "id" }).put(project);
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
    const storage = await import("/src/components/Utilities/codePlaygroundStorage.ts");
    const loaded = await storage.loadLibraryProject(project.id);
    check(loaded.files[0].content === "original" && loaded.files[1].content === project.files[1].content, "Migration lost content");
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("lycium-code-studio");
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    const metadata = await new Promise((resolve, reject) => {
      const request = db.transaction("project-records").objectStore("project-records").get(project.id);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    check(metadata.files.every(file => file.content === ""), "File bodies still stored in metadata");
    db.close();
    const edited = { ...loaded, files: loaded.files.map(file => file.id === "a" ? { ...file, content: "edited" } : file) };
    const writes = [];
    let fullBodyReads = 0;
    const originalGetAll = IDBIndex.prototype.getAll;
    IDBIndex.prototype.getAll = function(...args) {
      if (this.objectStore.name === "project-file-content") fullBodyReads++;
      return originalGetAll.apply(this, args);
    };
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(value, ...args) {
      if (this.name === "project-file-content") writes.push(value.id);
      return originalPut.call(this, value, ...args);
    };
    try { await storage.saveSandboxProjects([edited], [loaded]); }
    finally { IDBObjectStore.prototype.put = originalPut; IDBIndex.prototype.getAll = originalGetAll; }
    check(fullBodyReads === 0, "Unchanged file bodies were read during an incremental save");
    check(writes.length === 1 && writes[0] === "a", "Unchanged file bodies were rewritten");
    check((await storage.loadLibraryProject(project.id)).files[0].content === "edited", "Edit was not persisted");
    let conflict = false;
    try { await storage.saveSandboxProjects([{ ...loaded, name: "Stale" }], [loaded]); }
    catch (error) { conflict = String(error).includes("another tab"); }
    check(conflict, "Stale write was not rejected");
    await storage.saveProjectSnapshot(edited, true, { always: true });
    const history = await storage.loadProjectSnapshots(project.id);
    check(history.length > 0 && history[0].project.files[0].content === "edited", "History could not be restored");
    await storage.deleteProjectSnapshots(project.id);
    check((await storage.loadProjectSnapshots(project.id)).length === 0, "History deletion failed");
    return ["version 4 migration", "separate file contents", "incremental save", "stale write rejection", "history restore and deletion"];
  });
  console.log(results.join("\n"));
} finally { await browser.close(); }
