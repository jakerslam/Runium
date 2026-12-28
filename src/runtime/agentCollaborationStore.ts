// One transaction owns each project update. Resolve only after commit so a
// successful operation can be read back immediately after a reload.
const DATABASE = "runium-agent-collaboration-v1";
const STORE = "projects";
let opening: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  if (!opening) opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error ?? new Error("Unable to open collaboration storage."));
    request.onblocked = () => reject(new Error("Collaboration storage is blocked by another tab."));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = undefined; };
      resolve(db);
    };
  }).catch(error => { opening = undefined; throw error; });
  return opening;
}

export async function updateCollaboration<T, R>(
  projectId: string, initial: () => T, update: (value: T) => R, write: boolean,
): Promise<R> {
  if (!projectId || projectId.length > 256) throw new Error("Invalid project.");
  const db = await database();
  return new Promise<R>((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = write
        ? db.transaction(STORE, "readwrite", { durability: "strict" })
        : db.transaction(STORE, "readonly");
    } catch (error) {
      if (!write) throw error;
      transaction = db.transaction(STORE, "readwrite");
    }
    let result: R;
    let failure: unknown;
    const store = transaction.objectStore(STORE);
    const read = store.get(projectId);
    read.onsuccess = () => {
      try {
        const value = (read.result as T | undefined) ?? initial();
        result = update(value);
        if (write) store.put(value, projectId);
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(result!);
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Collaboration storage failed."));
    transaction.onerror = () => { /* onabort carries the failure */ };
  });
}
